const express = require('express');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { generateListItems, suggestListMetadata } = require('../services/claude');
const { lookupByName } = require('../services/geo');

const router = express.Router();

// ─── Master Lists ───────────────────────────────────────────────────────────

// Search / browse master lists
router.get('/master', (req, res) => {
  const { q, category, sort = 'popular' } = req.query;
  let query = `
    SELECT ml.*,
      COUNT(DISTINCT ul.id) as tracker_count,
      u.username as creator_username
    FROM master_lists ml
    LEFT JOIN user_lists ul ON ul.master_list_id = ml.id
    LEFT JOIN users u ON u.id = ml.creator_user_id
  `;
  const params = [];
  const conditions = [];

  if (q) {
    conditions.push('(ml.name LIKE ? OR ml.description LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (category && category !== 'all') {
    conditions.push('ml.category = ?');
    params.push(category);
  }
  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' GROUP BY ml.id';
  if (sort === 'popular') query += ' ORDER BY tracker_count DESC, ml.created_at DESC';
  else if (sort === 'newest') query += ' ORDER BY ml.created_at DESC';
  else query += ' ORDER BY ml.name ASC';

  const lists = db.prepare(query).all(...params);
  res.json(lists);
});

// Get single master list with items
router.get('/master/:id', (req, res) => {
  const list = db.prepare(`
    SELECT ml.*, COUNT(DISTINCT ul.id) as tracker_count, u.username as creator_username
    FROM master_lists ml
    LEFT JOIN user_lists ul ON ul.master_list_id = ml.id
    LEFT JOIN users u ON u.id = ml.creator_user_id
    WHERE ml.id = ?
    GROUP BY ml.id
  `).get(req.params.id);
  if (!list) return res.status(404).json({ error: 'List not found' });

  const items = db.prepare('SELECT * FROM master_list_items WHERE master_list_id = ? ORDER BY name').all(list.id);
  items.forEach(item => {
    try { item.tags = JSON.parse(item.tags); } catch { item.tags = []; }
  });

  res.json({ ...list, items });
});

// Search similar master lists (for AI flow deduplication)
router.get('/master/search/similar', (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);

  const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  if (!words.length) return res.json([]);

  const conditions = words.map(() => '(LOWER(ml.name) LIKE ? OR LOWER(ml.description) LIKE ?)');
  const params = words.flatMap(w => [`%${w}%`, `%${w}%`]);

  const lists = db.prepare(`
    SELECT ml.*, COUNT(DISTINCT ul.id) as tracker_count
    FROM master_lists ml
    LEFT JOIN user_lists ul ON ul.master_list_id = ml.id
    WHERE ${conditions.join(' OR ')}
    GROUP BY ml.id
    ORDER BY tracker_count DESC
    LIMIT 5
  `).all(...params);

  res.json(lists);
});

// ─── AI Generation ──────────────────────────────────────────────────────────

// Generate metadata preview
router.post('/generate/metadata', requireAuth, async (req, res) => {
  const { goal } = req.body;
  if (!goal) return res.status(400).json({ error: 'Goal is required' });

  try {
    const metadata = await suggestListMetadata(goal);
    res.json(metadata);
  } catch (err) {
    console.error('Metadata generation error:', err);
    res.status(500).json({ error: 'Failed to generate metadata' });
  }
});

// Generate and create a new master list
router.post('/generate', requireAuth, async (req, res) => {
  const { goal, name, description, category } = req.body;
  if (!goal) return res.status(400).json({ error: 'Goal is required' });

  try {
    const resolvedCategory = category || 'other';
    const items = await generateListItems(goal, resolvedCategory);

    const listResult = db.prepare(
      'INSERT INTO master_lists (name, description, category, creator_user_id, item_count) VALUES (?, ?, ?, ?, ?)'
    ).run(name || goal, description || '', resolvedCategory, req.user.id, items.length);

    const masterListId = listResult.lastInsertRowid;

    const insertItem = db.prepare(
      'INSERT INTO master_list_items (master_list_id, name, lat, lng, country, city, tags, geo_place_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );

    const insertMany = db.transaction((items) => {
      for (const item of items) {
        // If geo_place_id not already set by claude.js geo lookup, try a fallback lookup
        let geoPlaceId = item.geo_place_id ?? null;
        if (!geoPlaceId && item.name) {
          const match = lookupByName(item.name, item.country ?? null);
          if (match) geoPlaceId = match.geo_id;
        }

        insertItem.run(
          masterListId,
          item.name,
          item.lat ?? null,
          item.lng ?? null,
          item.country ?? null,
          item.city ?? null,
          JSON.stringify(item.tags || []),
          geoPlaceId
        );
      }
    });
    insertMany(items);

    // Update item count
    db.prepare('UPDATE master_lists SET item_count = ? WHERE id = ?').run(items.length, masterListId);

    const masterList = db.prepare('SELECT * FROM master_lists WHERE id = ?').get(masterListId);
    res.json({ masterList, itemCount: items.length });
  } catch (err) {
    console.error('List generation error:', err);
    res.status(500).json({ error: 'Failed to generate list: ' + err.message });
  }
});

// ─── User Lists ─────────────────────────────────────────────────────────────

// Get all user lists for current user
router.get('/my', requireAuth, (req, res) => {
  const lists = db.prepare(`
    SELECT ul.*, ml.name, ml.description, ml.category, ml.item_count,
      COUNT(DISTINCT uli.id) as visited_count,
      MAX(uli.created_at) as last_activity
    FROM user_lists ul
    JOIN master_lists ml ON ml.id = ul.master_list_id
    LEFT JOIN user_list_items uli ON uli.user_list_id = ul.id
    WHERE ul.user_id = ?
    GROUP BY ul.id
    ORDER BY last_activity DESC NULLS LAST, ul.created_at DESC
  `).all(req.user.id);
  res.json(lists);
});

// Start tracking a master list
router.post('/track/:masterListId', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT id FROM user_lists WHERE user_id = ? AND master_list_id = ?')
    .get(req.user.id, req.params.masterListId);
  if (existing) return res.json({ userListId: existing.id, alreadyTracking: true });

  const result = db.prepare('INSERT INTO user_lists (user_id, master_list_id) VALUES (?, ?)').run(
    req.user.id, req.params.masterListId
  );
  res.json({ userListId: result.lastInsertRowid, alreadyTracking: false });
});

// Get user list detail with items
router.get('/my/:id', requireAuth, (req, res) => {
  const list = db.prepare(`
    SELECT ul.*, ml.name, ml.description, ml.category, ml.item_count
    FROM user_lists ul
    JOIN master_lists ml ON ml.id = ul.master_list_id
    WHERE ul.id = ? AND ul.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!list) return res.status(404).json({ error: 'List not found' });

  const items = db.prepare(`
    SELECT mli.*,
      uli.id as user_item_id,
      uli.visited_at,
      uli.notes,
      uli.rating,
      uli.created_at as logged_at
    FROM master_list_items mli
    LEFT JOIN user_list_items uli ON uli.master_list_item_id = mli.id AND uli.user_list_id = ?
    WHERE mli.master_list_id = ?
    ORDER BY mli.name
  `).all(list.id, list.master_list_id);

  items.forEach(item => {
    try { item.tags = JSON.parse(item.tags); } catch { item.tags = []; }
    item.visited = !!item.user_item_id;
  });

  res.json({ ...list, items });
});

// Log / update a visit
router.put('/my/:listId/items/:itemId', requireAuth, (req, res) => {
  const { visited_at, notes, rating } = req.body;

  const list = db.prepare('SELECT id FROM user_lists WHERE id = ? AND user_id = ?').get(req.params.listId, req.user.id);
  if (!list) return res.status(404).json({ error: 'List not found' });

  const existing = db.prepare('SELECT id FROM user_list_items WHERE user_list_id = ? AND master_list_item_id = ?')
    .get(req.params.listId, req.params.itemId);

  if (existing) {
    db.prepare('UPDATE user_list_items SET visited_at = ?, notes = ?, rating = ? WHERE id = ?')
      .run(visited_at, notes, rating, existing.id);
    res.json({ success: true, id: existing.id });
  } else {
    const result = db.prepare(
      'INSERT INTO user_list_items (user_list_id, master_list_item_id, visited_at, notes, rating) VALUES (?, ?, ?, ?, ?)'
    ).run(req.params.listId, req.params.itemId, visited_at, notes, rating);
    res.json({ success: true, id: result.lastInsertRowid });
  }
});

// Unmark a visit
router.delete('/my/:listId/items/:itemId', requireAuth, (req, res) => {
  const list = db.prepare('SELECT id FROM user_lists WHERE id = ? AND user_id = ?').get(req.params.listId, req.user.id);
  if (!list) return res.status(404).json({ error: 'List not found' });

  db.prepare('DELETE FROM user_list_items WHERE user_list_id = ? AND master_list_item_id = ?')
    .run(req.params.listId, req.params.itemId);
  res.json({ success: true });
});

// Update list privacy
router.patch('/my/:id', requireAuth, (req, res) => {
  const { is_public } = req.body;
  const list = db.prepare('SELECT id FROM user_lists WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!list) return res.status(404).json({ error: 'List not found' });

  db.prepare('UPDATE user_lists SET is_public = ? WHERE id = ?').run(is_public ? 1 : 0, req.params.id);
  res.json({ success: true });
});

// Stop tracking a list
router.delete('/my/:id', requireAuth, (req, res) => {
  const list = db.prepare('SELECT id FROM user_lists WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!list) return res.status(404).json({ error: 'List not found' });

  db.prepare('DELETE FROM user_lists WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── Public / Shared Lists ───────────────────────────────────────────────────

router.get('/public/:userListId', (req, res) => {
  const list = db.prepare(`
    SELECT ul.*, ml.name, ml.description, ml.category, ml.item_count,
      u.username as owner_username
    FROM user_lists ul
    JOIN master_lists ml ON ml.id = ul.master_list_id
    JOIN users u ON u.id = ul.user_id
    WHERE ul.id = ? AND ul.is_public = 1
  `).get(req.params.userListId);
  if (!list) return res.status(404).json({ error: 'List not found or not public' });

  const items = db.prepare(`
    SELECT mli.*,
      uli.id as user_item_id,
      uli.visited_at,
      uli.notes,
      uli.rating
    FROM master_list_items mli
    LEFT JOIN user_list_items uli ON uli.master_list_item_id = mli.id AND uli.user_list_id = ?
    WHERE mli.master_list_id = ?
    ORDER BY mli.name
  `).all(list.id, list.master_list_id);

  items.forEach(item => {
    try { item.tags = JSON.parse(item.tags); } catch { item.tags = []; }
    item.visited = !!item.user_item_id;
  });

  res.json({ ...list, items });
});

module.exports = router;
