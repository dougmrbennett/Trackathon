const express = require('express');
const router = express.Router();

// GET /api/geo/:geo_id/polygon
// Returns a GeoJSON Feature with the polygon for a named country or state/region.
// Uses Nominatim (OpenStreetMap) to look up the boundary.
router.get('/:geo_id/polygon', async (req, res) => {
  const { geo_id } = req.params;

  try {
    const url =
      `https://nominatim.openstreetmap.org/search` +
      `?q=${encodeURIComponent(geo_id)}` +
      `&format=geojson&limit=1&polygon_geojson=1`;

    const response = await fetch(url, {
      headers: { 'User-Agent': 'Trackathon/1.0 (geo-lookup)' },
    });

    if (!response.ok) {
      return res.status(502).json({ error: 'Upstream geo service error' });
    }

    const data = await response.json();

    if (!data.features || data.features.length === 0) {
      return res.status(404).json({ error: `No polygon found for: ${geo_id}` });
    }

    res.json(data.features[0]);
  } catch (err) {
    console.error('[geo] Error fetching polygon for', geo_id, err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
