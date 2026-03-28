const express = require('express');
const db = require('../db/database');

const router = express.Router();

// Public profile
router.get('/:username', (req, res) => {
  const user = db.prepare('SELECT id, username, created_at FROM users WHERE username = ?').get(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const lists = db.prepare(`
    SELECT ul.id, ul.created_at, ul.is_public,
      ml.name, ml.description, ml.category, ml.item_count,
      COUNT(DISTINCT uli.id) as visited_count,
      MAX(uli.created_at) as last_activity
    FROM user_lists ul
    JOIN master_lists ml ON ml.id = ul.master_list_id
    LEFT JOIN user_list_items uli ON uli.user_list_id = ul.id
    WHERE ul.user_id = ? AND ul.is_public = 1
    GROUP BY ul.id
    ORDER BY last_activity DESC NULLS LAST, ul.created_at DESC
  `).all(user.id);

  res.json({ user, lists });
});

module.exports = router;
