const express = require('express');
const https = require('https');
const router = express.Router();

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    const options = {
      headers: {
        'User-Agent': 'Trackathon/1.0 (geographic data lookup)',
        'Accept': 'application/json'
      }
    };
    https.get(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`Failed to parse JSON from ${url}: ${e.message}`)); }
      });
    }).on('error', reject);
  });
}

// GET /api/geo/search?q=France&levels=country&limit=1
// Returns array of { id, name, iso2, iso3, geo_type }
router.get('/search', async (req, res) => {
  const { q, levels = 'country', limit = '5' } = req.query;
  if (!q || !q.trim()) return res.json([]);

  const lim = Math.min(parseInt(limit) || 5, 20);

  try {
    if (levels === 'country') {
      let data;
      try {
        data = await httpsGet(
          `https://restcountries.com/v3.1/name/${encodeURIComponent(q.trim())}?fields=name,cca2,cca3`
        );
      } catch (e) {
        console.error('REST Countries API error:', e.message);
        return res.json([]);
      }

      if (!Array.isArray(data)) return res.json([]);

      return res.json(data.slice(0, lim).map(c => ({
        id: c.cca3,
        name: c.name.common,
        iso2: c.cca2,
        iso3: c.cca3,
        geo_type: 'country'
      })));
    }

    // For state/province/region: use Nominatim
    let data;
    try {
      data = await httpsGet(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q.trim())}&format=json&limit=${lim}&addressdetails=1`
      );
    } catch (e) {
      console.error('Nominatim search error:', e.message);
      return res.json([]);
    }

    if (!Array.isArray(data)) return res.json([]);

    return res.json(data.map(item => ({
      id: `${item.osm_type.charAt(0).toUpperCase()}${item.osm_id}`,
      name: item.display_name.split(',')[0].trim(),
      iso2: item.address?.country_code?.toUpperCase() || null,
      iso3: null,
      geo_type: levels
    })));

  } catch (err) {
    console.error('Geo search error:', err.message);
    res.status(500).json({ error: 'Geo search failed' });
  }
});

// GET /api/geo/:geo_id/polygon
// geo_id is either an ISO alpha-3 code (for countries) or an OSM ID like "R12345"
// Returns GeoJSON geometry object
router.get('/:geo_id/polygon', async (req, res) => {
  const { geo_id } = req.params;

  try {
    const osmTypeMap = { R: 'relation', W: 'way', N: 'node' };
    const typeChar = geo_id.charAt(0);
    const osmId = geo_id.slice(1);

    if (osmTypeMap[typeChar] && /^\d+$/.test(osmId)) {
      // OSM ID lookup via Nominatim
      let data;
      try {
        data = await httpsGet(
          `https://nominatim.openstreetmap.org/lookup?osm_ids=${geo_id}&format=json&polygon_geojson=1`
        );
      } catch (e) {
        console.error('Nominatim lookup error:', e.message);
        return res.status(502).json({ error: 'Polygon lookup failed' });
      }

      if (Array.isArray(data) && data[0]?.geojson) {
        return res.json(data[0].geojson);
      }
    } else {
      // Treat geo_id as a name and search for it
      let data;
      try {
        data = await httpsGet(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(geo_id)}&format=json&polygon_geojson=1&limit=1`
        );
      } catch (e) {
        console.error('Nominatim search error:', e.message);
        return res.status(502).json({ error: 'Polygon lookup failed' });
      }

      if (Array.isArray(data) && data[0]?.geojson) {
        return res.json(data[0].geojson);
      }
    }

    res.status(404).json({ error: 'Polygon not found' });
  } catch (err) {
    console.error('Geo polygon error:', err.message);
    res.status(500).json({ error: 'Failed to fetch polygon' });
  }
});

module.exports = router;
