const express = require('express');
const db = require('../db/database');
const { getAncestors } = require('../services/geo');

const router = express.Router();

// GET /api/geo/search?q=santa+barbara&levels=city,state,country&limit=10
router.get('/search', (req, res) => {
  const { q, levels, limit = 10 } = req.query;
  if (!q || !q.trim()) return res.json([]);

  const searchTerm = `%${q.trim()}%`;
  const maxLimit = Math.min(parseInt(limit, 10) || 10, 100);

  const params = [searchTerm, searchTerm];
  let levelClause = '';

  if (levels) {
    const levelList = levels.split(',').map(l => l.trim()).filter(Boolean);
    if (levelList.length) {
      levelClause = `AND level IN (${levelList.map(() => '?').join(',')})`;
      params.push(...levelList);
    }
  }

  params.push(maxLimit);

  const rows = db.prepare(`
    SELECT geo_id, name, ascii_name, level, parent_geo_id, lat, lng, iso2, population
    FROM geo_places
    WHERE (LOWER(name) LIKE LOWER(?) OR LOWER(ascii_name) LIKE LOWER(?))
    ${levelClause}
    ORDER BY
      CASE
        WHEN LOWER(ascii_name) = LOWER(?) THEN 0
        WHEN LOWER(name) = LOWER(?) THEN 0
        ELSE 1
      END,
      population DESC NULLS LAST
    LIMIT ?
  `).all(...params.slice(0, 2), q.trim(), q.trim(), ...params.slice(2));

  res.json(rows);
});

// GET /api/geo/:geo_id  — single place with full ancestor hierarchy
router.get('/:geo_id/polygon', (req, res) => {
  const place = db.prepare(
    'SELECT geo_id, polygon_geojson FROM geo_places WHERE geo_id = ?'
  ).get(req.params.geo_id);

  if (!place) return res.status(404).json({ error: 'Place not found' });
  if (!place.polygon_geojson) return res.json({ geo_id: place.geo_id, polygon_geojson: null });

  res.json({ geo_id: place.geo_id, polygon_geojson: place.polygon_geojson });
});

router.get('/:geo_id', (req, res) => {
  const place = db.prepare(
    'SELECT geo_id, name, ascii_name, level, parent_geo_id, lat, lng, iso2, iso3, fips, population, timezone, geonames_id FROM geo_places WHERE geo_id = ?'
  ).get(req.params.geo_id);

  if (!place) return res.status(404).json({ error: 'Place not found' });

  const ancestors = getAncestors(req.params.geo_id);
  res.json({ ...place, ancestors });
});

module.exports = router;
