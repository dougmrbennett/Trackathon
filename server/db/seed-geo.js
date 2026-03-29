const path = require('path');
const geoData = require('./geo-data.json');

module.exports = function seedGeo(db) {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO geo_hierarchy (geo_id, geo_type, name, parent_geo_id, parent_geo_type)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertAll = db.transaction(() => {
    for (const country of geoData.countries) {
      insert.run(country.geo_id, country.geo_type, country.name, null, null);
    }
    for (const state of geoData.us_states) {
      insert.run(state.geo_id, state.geo_type, state.name, state.parent_geo_id, state.parent_geo_type);
    }
    for (const city of geoData.cities) {
      insert.run(city.geo_id, city.geo_type, city.name, city.parent_geo_id, city.parent_geo_type);
    }
  });

  insertAll();
};
