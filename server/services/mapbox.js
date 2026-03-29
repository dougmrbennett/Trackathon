const https = require('https');

/**
 * Geocode a place name using Mapbox Geocoding API.
 * Returns { lat, lng } or null if not found.
 */
async function geocode(query, countryHint = null) {
  const token = process.env.MAPBOX_TOKEN;
  if (!token) return null;

  const encoded = encodeURIComponent(query);
  const countryParam = countryHint ? `&country=${countryHint.toLowerCase()}` : '';
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encoded}.json?access_token=${token}&limit=1${countryParam}`;

  return new Promise((resolve) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const feature = json.features?.[0];
          if (feature) {
            const [lng, lat] = feature.center;
            resolve({ lat, lng });
          } else {
            resolve(null);
          }
        } catch {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

/**
 * Fill in missing coordinates for a list of items using Mapbox Geocoding.
 * Only geocodes items where lat or lng is null/undefined.
 */
async function geocodeMissingItems(items) {
  const results = [];
  for (const item of items) {
    if (item.lat != null && item.lng != null) {
      results.push(item);
      continue;
    }
    // Skip non-place geo types that legitimately have no coordinates
    if (item.geo_type === 'country' || item.geo_type === 'state') {
      results.push(item);
      continue;
    }
    const query = [item.name, item.city, item.country].filter(Boolean).join(', ');
    const coords = await geocode(query, item.country);
    results.push(coords ? { ...item, lat: coords.lat, lng: coords.lng } : item);
  }
  return results;
}

module.exports = { geocode, geocodeMissingItems };
