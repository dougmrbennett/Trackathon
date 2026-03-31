'use strict';

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const readline = require('readline');

const TMP_DIR = '/tmp/trackathon-geo';

// ─── Continent seed data ─────────────────────────────────────────────────────

const CONTINENTS = [
  { geo_id: 'AF', name: 'Africa',        ascii_name: 'Africa',        lat: 8.7832,   lng: 34.5085   },
  { geo_id: 'AN', name: 'Antarctica',    ascii_name: 'Antarctica',    lat: -82.8628, lng: 135.0     },
  { geo_id: 'AS', name: 'Asia',          ascii_name: 'Asia',          lat: 34.0479,  lng: 100.6197  },
  { geo_id: 'EU', name: 'Europe',        ascii_name: 'Europe',        lat: 54.5260,  lng: 15.2551   },
  { geo_id: 'NA', name: 'North America', ascii_name: 'North America', lat: 54.5260,  lng: -105.2551 },
  { geo_id: 'OC', name: 'Oceania',       ascii_name: 'Oceania',       lat: -22.7359, lng: 140.0188  },
  { geo_id: 'SA', name: 'South America', ascii_name: 'South America', lat: -8.7832,  lng: -55.4915  },
];

// ─── US state/territory seed data ────────────────────────────────────────────

const US_STATES = [
  { geo_id: 'US-AL', name: 'Alabama',                      ascii_name: 'Alabama',                      fips: '01', lat: 32.806671, lng: -86.791130 },
  { geo_id: 'US-AK', name: 'Alaska',                       ascii_name: 'Alaska',                       fips: '02', lat: 61.370716, lng: -152.404419 },
  { geo_id: 'US-AZ', name: 'Arizona',                      ascii_name: 'Arizona',                      fips: '04', lat: 33.729759, lng: -111.431221 },
  { geo_id: 'US-AR', name: 'Arkansas',                     ascii_name: 'Arkansas',                     fips: '05', lat: 34.969704, lng: -92.373123 },
  { geo_id: 'US-CA', name: 'California',                   ascii_name: 'California',                   fips: '06', lat: 36.116203, lng: -119.681564 },
  { geo_id: 'US-CO', name: 'Colorado',                     ascii_name: 'Colorado',                     fips: '08', lat: 39.059811, lng: -105.311104 },
  { geo_id: 'US-CT', name: 'Connecticut',                  ascii_name: 'Connecticut',                  fips: '09', lat: 41.597782, lng: -72.755371 },
  { geo_id: 'US-DE', name: 'Delaware',                     ascii_name: 'Delaware',                     fips: '10', lat: 39.318523, lng: -75.507141 },
  { geo_id: 'US-FL', name: 'Florida',                      ascii_name: 'Florida',                      fips: '12', lat: 27.766279, lng: -81.686783 },
  { geo_id: 'US-GA', name: 'Georgia',                      ascii_name: 'Georgia',                      fips: '13', lat: 33.040619, lng: -83.643074 },
  { geo_id: 'US-HI', name: 'Hawaii',                       ascii_name: 'Hawaii',                       fips: '15', lat: 21.094318, lng: -157.498337 },
  { geo_id: 'US-ID', name: 'Idaho',                        ascii_name: 'Idaho',                        fips: '16', lat: 44.240459, lng: -114.478828 },
  { geo_id: 'US-IL', name: 'Illinois',                     ascii_name: 'Illinois',                     fips: '17', lat: 40.349457, lng: -88.986137 },
  { geo_id: 'US-IN', name: 'Indiana',                      ascii_name: 'Indiana',                      fips: '18', lat: 39.849426, lng: -86.258278 },
  { geo_id: 'US-IA', name: 'Iowa',                         ascii_name: 'Iowa',                         fips: '19', lat: 42.011539, lng: -93.210526 },
  { geo_id: 'US-KS', name: 'Kansas',                       ascii_name: 'Kansas',                       fips: '20', lat: 38.526600, lng: -96.726486 },
  { geo_id: 'US-KY', name: 'Kentucky',                     ascii_name: 'Kentucky',                     fips: '21', lat: 37.668140, lng: -84.670067 },
  { geo_id: 'US-LA', name: 'Louisiana',                    ascii_name: 'Louisiana',                    fips: '22', lat: 31.169960, lng: -91.867805 },
  { geo_id: 'US-ME', name: 'Maine',                        ascii_name: 'Maine',                        fips: '23', lat: 44.693947, lng: -69.381927 },
  { geo_id: 'US-MD', name: 'Maryland',                     ascii_name: 'Maryland',                     fips: '24', lat: 39.063946, lng: -76.802101 },
  { geo_id: 'US-MA', name: 'Massachusetts',                ascii_name: 'Massachusetts',                fips: '25', lat: 42.230171, lng: -71.530106 },
  { geo_id: 'US-MI', name: 'Michigan',                     ascii_name: 'Michigan',                     fips: '26', lat: 43.326618, lng: -84.536095 },
  { geo_id: 'US-MN', name: 'Minnesota',                    ascii_name: 'Minnesota',                    fips: '27', lat: 45.694454, lng: -93.900192 },
  { geo_id: 'US-MS', name: 'Mississippi',                  ascii_name: 'Mississippi',                  fips: '28', lat: 32.741646, lng: -89.678696 },
  { geo_id: 'US-MO', name: 'Missouri',                     ascii_name: 'Missouri',                     fips: '29', lat: 38.456085, lng: -92.288368 },
  { geo_id: 'US-MT', name: 'Montana',                      ascii_name: 'Montana',                      fips: '30', lat: 46.921925, lng: -110.454353 },
  { geo_id: 'US-NE', name: 'Nebraska',                     ascii_name: 'Nebraska',                     fips: '31', lat: 41.125370, lng: -98.268082 },
  { geo_id: 'US-NV', name: 'Nevada',                       ascii_name: 'Nevada',                       fips: '32', lat: 38.313515, lng: -117.055374 },
  { geo_id: 'US-NH', name: 'New Hampshire',                ascii_name: 'New Hampshire',                fips: '33', lat: 43.452492, lng: -71.563896 },
  { geo_id: 'US-NJ', name: 'New Jersey',                   ascii_name: 'New Jersey',                   fips: '34', lat: 40.298904, lng: -74.521011 },
  { geo_id: 'US-NM', name: 'New Mexico',                   ascii_name: 'New Mexico',                   fips: '35', lat: 34.840515, lng: -106.248482 },
  { geo_id: 'US-NY', name: 'New York',                     ascii_name: 'New York',                     fips: '36', lat: 42.165726, lng: -74.948051 },
  { geo_id: 'US-NC', name: 'North Carolina',               ascii_name: 'North Carolina',               fips: '37', lat: 35.630066, lng: -79.806419 },
  { geo_id: 'US-ND', name: 'North Dakota',                 ascii_name: 'North Dakota',                 fips: '38', lat: 47.528912, lng: -99.784012 },
  { geo_id: 'US-OH', name: 'Ohio',                         ascii_name: 'Ohio',                         fips: '39', lat: 40.388783, lng: -82.764915 },
  { geo_id: 'US-OK', name: 'Oklahoma',                     ascii_name: 'Oklahoma',                     fips: '40', lat: 35.565342, lng: -96.928917 },
  { geo_id: 'US-OR', name: 'Oregon',                       ascii_name: 'Oregon',                       fips: '41', lat: 44.572021, lng: -122.070938 },
  { geo_id: 'US-PA', name: 'Pennsylvania',                 ascii_name: 'Pennsylvania',                 fips: '42', lat: 40.590752, lng: -77.209755 },
  { geo_id: 'US-RI', name: 'Rhode Island',                 ascii_name: 'Rhode Island',                 fips: '44', lat: 41.680893, lng: -71.511780 },
  { geo_id: 'US-SC', name: 'South Carolina',               ascii_name: 'South Carolina',               fips: '45', lat: 33.856892, lng: -80.945007 },
  { geo_id: 'US-SD', name: 'South Dakota',                 ascii_name: 'South Dakota',                 fips: '46', lat: 44.299782, lng: -99.438828 },
  { geo_id: 'US-TN', name: 'Tennessee',                    ascii_name: 'Tennessee',                    fips: '47', lat: 35.747845, lng: -86.692345 },
  { geo_id: 'US-TX', name: 'Texas',                        ascii_name: 'Texas',                        fips: '48', lat: 31.054487, lng: -97.563461 },
  { geo_id: 'US-UT', name: 'Utah',                         ascii_name: 'Utah',                         fips: '49', lat: 40.150032, lng: -111.862434 },
  { geo_id: 'US-VT', name: 'Vermont',                      ascii_name: 'Vermont',                      fips: '50', lat: 44.045876, lng: -72.710686 },
  { geo_id: 'US-VA', name: 'Virginia',                     ascii_name: 'Virginia',                     fips: '51', lat: 37.769337, lng: -78.169968 },
  { geo_id: 'US-WA', name: 'Washington',                   ascii_name: 'Washington',                   fips: '53', lat: 47.400902, lng: -121.490494 },
  { geo_id: 'US-WV', name: 'West Virginia',                ascii_name: 'West Virginia',                fips: '54', lat: 38.491226, lng: -80.954453 },
  { geo_id: 'US-WI', name: 'Wisconsin',                    ascii_name: 'Wisconsin',                    fips: '55', lat: 44.268543, lng: -89.616508 },
  { geo_id: 'US-WY', name: 'Wyoming',                      ascii_name: 'Wyoming',                      fips: '56', lat: 42.755966, lng: -107.302490 },
  { geo_id: 'US-DC', name: 'District of Columbia',        ascii_name: 'District of Columbia',         fips: '11', lat: 38.897438, lng: -77.026817 },
  { geo_id: 'US-PR', name: 'Puerto Rico',                  ascii_name: 'Puerto Rico',                  fips: '72', lat: 18.220833, lng: -66.590149 },
  { geo_id: 'US-GU', name: 'Guam',                         ascii_name: 'Guam',                         fips: '66', lat: 13.444304, lng: 144.793731 },
  { geo_id: 'US-VI', name: 'United States Virgin Islands', ascii_name: 'United States Virgin Islands', fips: '78', lat: 18.335765, lng: -64.896335 },
  { geo_id: 'US-AS', name: 'American Samoa',               ascii_name: 'American Samoa',               fips: '60', lat: -14.270972, lng: -170.132217 },
  { geo_id: 'US-MP', name: 'Northern Mariana Islands',     ascii_name: 'Northern Mariana Islands',     fips: '69', lat: 17.330830, lng: 145.384690 },
];

// Countries that use "state" terminology for admin1
const STATE_COUNTRIES = new Set([
  'US', 'AU', 'BR', 'MX', 'IN', 'DE', 'MY', 'NG', 'VE', 'ET',
  'SS', 'SD', 'MM', 'SO', 'FM', 'PW',
]);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const protocol = url.startsWith('https') ? https : http;
    const req = protocol.get(url, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        file.destroy();
        try { fs.unlinkSync(dest); } catch (_) {}
        return download(res.headers.location, dest).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        file.destroy();
        try { fs.unlinkSync(dest); } catch (_) {}
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
    });
    req.on('error', (err) => {
      try { fs.unlinkSync(dest); } catch (_) {}
      reject(err);
    });
  });
}

/**
 * Parse a single CSV line, handling quoted fields containing commas.
 */
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

/**
 * Read a text file line by line, calling cb(line) for each line.
 * Returns a promise that resolves when done.
 */
function readLines(filePath, cb) {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: fs.createReadStream(filePath, { encoding: 'utf8' }),
      crlfDelay: Infinity,
    });
    rl.on('line', cb);
    rl.on('close', resolve);
    rl.on('error', reject);
  });
}

// ─── Seed stages ─────────────────────────────────────────────────────────────

function seedContinents(db) {
  console.log('[geo-seed] Importing continents...');
  const insert = db.prepare(`
    INSERT OR IGNORE INTO geo_places (geo_id, name, ascii_name, level, lat, lng)
    VALUES (?, ?, ?, 'continent', ?, ?)
  `);
  const insertMany = db.transaction((rows) => {
    for (const r of rows) insert.run(r.geo_id, r.name, r.ascii_name, r.lat, r.lng);
  });
  insertMany(CONTINENTS);
  console.log(`[geo-seed] Continents done (${CONTINENTS.length})`);
}

async function seedCountries(db) {
  console.log('[geo-seed] Importing countries...');
  const csvPath = path.join(TMP_DIR, 'country-codes.csv');
  await download(
    'https://raw.githubusercontent.com/datasets/country-codes/master/data/country-codes.csv',
    csvPath
  );

  const insert = db.prepare(`
    INSERT OR IGNORE INTO geo_places
      (geo_id, name, ascii_name, level, parent_geo_id, iso2, iso3, geonames_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let headers = null;
  let count = 0;

  const insertMany = db.transaction((rows) => {
    for (const r of rows) {
      insert.run(r.geo_id, r.name, r.ascii_name, r.level, r.parent_geo_id, r.iso2, r.iso3, r.geonames_id);
      count++;
    }
  });

  const batch = [];

  await readLines(csvPath, (line) => {
    if (!headers) {
      headers = parseCSVLine(line);
      return;
    }
    const cols = parseCSVLine(line);
    const row = {};
    headers.forEach((h, i) => { row[h] = (cols[i] || '').trim(); });

    const iso2 = row['ISO3166-1-Alpha-2'] || row['Alpha-2'] || '';
    const iso3 = row['ISO3166-1-Alpha-3'] || row['Alpha-3'] || '';
    const name = row['official_name_en'] || row['name'] || row['CLDR display name'] || '';
    const continent = row['Continent'] || row['continent'] || '';
    const isIndependent = row['is_independent'] || row['Independent'] || '';
    const geonamesId = parseInt(row['Geoname ID'] || row['geonameid'] || '0', 10) || null;

    if (!iso2 || iso2.length !== 2 || !name) return;

    const level = (isIndependent === 'Yes' || isIndependent === 'true' || isIndependent === '1')
      ? 'country'
      : 'territory';

    // Map 2-letter continent code to geo_id
    const parentGeoId = continent && continent.length === 2 ? continent : null;

    batch.push({
      geo_id: iso2,
      name,
      ascii_name: name,
      level,
      parent_geo_id: parentGeoId,
      iso2,
      iso3: iso3 || null,
      geonames_id: geonamesId,
    });
  });

  if (batch.length) insertMany(batch);
  console.log(`[geo-seed] Countries/territories done (${count})`);
}

async function seedCountryPolygons(db) {
  console.log('[geo-seed] Importing country polygons...');
  const geojsonPath = path.join(TMP_DIR, 'countries.geojson');
  await download(
    'https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson',
    geojsonPath
  );

  let geojson;
  try {
    const raw = fs.readFileSync(geojsonPath, 'utf8');
    geojson = JSON.parse(raw);
  } catch (err) {
    console.error('[geo-seed] Failed to parse countries.geojson:', err.message);
    return;
  }

  const update = db.prepare(`
    UPDATE geo_places SET polygon_geojson = ?, lat = COALESCE(lat, ?), lng = COALESCE(lng, ?)
    WHERE iso2 = ? AND (level = 'country' OR level = 'territory')
  `);

  const updateMany = db.transaction((features) => {
    let updated = 0;
    for (const feature of features) {
      const iso2 = feature.properties && (
        feature.properties.ISO_A2 ||
        feature.properties.iso_a2 ||
        feature.properties['ISO3166-1-Alpha-2']
      );
      if (!iso2 || iso2 === '-99') continue;

      const geometry = feature.geometry;
      if (!geometry) continue;

      // Compute approximate centroid from bounding box
      let lat = null;
      let lng = null;
      try {
        const coords = getAllCoords(geometry);
        if (coords.length) {
          lat = coords.reduce((s, c) => s + c[1], 0) / coords.length;
          lng = coords.reduce((s, c) => s + c[0], 0) / coords.length;
        }
      } catch (_) {}

      update.run(JSON.stringify(geometry), lat, lng, iso2);
      updated++;
    }
    return updated;
  });

  const updated = updateMany(geojson.features || []);
  console.log(`[geo-seed] Country polygons done (${updated} updated)`);
}

/** Flatten all coordinate pairs from any GeoJSON geometry */
function getAllCoords(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Point') return [geometry.coordinates];
  if (geometry.type === 'LineString') return geometry.coordinates;
  if (geometry.type === 'Polygon') return geometry.coordinates.flat(1);
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat(2);
  if (geometry.type === 'MultiLineString') return geometry.coordinates.flat(1);
  return [];
}

function seedUSStates(db) {
  console.log('[geo-seed] Importing US states...');
  const insert = db.prepare(`
    INSERT OR IGNORE INTO geo_places
      (geo_id, name, ascii_name, level, parent_geo_id, fips, lat, lng)
    VALUES (?, ?, ?, 'state', 'US', ?, ?, ?)
  `);
  const insertMany = db.transaction((rows) => {
    for (const r of rows) insert.run(r.geo_id, r.name, r.ascii_name, r.fips, r.lat, r.lng);
  });
  insertMany(US_STATES);
  console.log(`[geo-seed] US states done (${US_STATES.length})`);
}

async function seedAdmin1(db) {
  console.log('[geo-seed] Importing world states/provinces...');
  const txtPath = path.join(TMP_DIR, 'admin1CodesASCII.txt');
  await download(
    'https://download.geonames.org/export/dump/admin1CodesASCII.txt',
    txtPath
  );

  const insert = db.prepare(`
    INSERT OR IGNORE INTO geo_places
      (geo_id, name, ascii_name, level, parent_geo_id, geonames_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const rows = [];
  await readLines(txtPath, (line) => {
    if (!line.trim()) return;
    const parts = line.split('\t');
    if (parts.length < 4) return;
    const key = parts[0].trim();        // e.g. US.CA
    const name = parts[1].trim();
    const asciiName = parts[2].trim();
    const geonamesId = parseInt(parts[3].trim(), 10) || null;

    const dotIdx = key.indexOf('.');
    if (dotIdx < 0) return;
    const countryCode = key.slice(0, dotIdx);   // e.g. US
    const admin1Code = key.slice(dotIdx + 1);   // e.g. CA

    const geoId = `${countryCode}-${admin1Code}`;

    const level = STATE_COUNTRIES.has(countryCode) ? 'state' : 'province';

    rows.push([geoId, name, asciiName, level, countryCode, geonamesId]);
  });

  const insertMany = db.transaction((r) => {
    for (const row of r) insert.run(...row);
  });
  insertMany(rows);
  console.log(`[geo-seed] World admin1 done (${rows.length})`);
}

async function seedCities(db) {
  console.log('[geo-seed] Importing cities (this may take a few minutes)...');
  const zipPath = path.join(TMP_DIR, 'cities1000.zip');
  await download(
    'https://download.geonames.org/export/dump/cities1000.zip',
    zipPath
  );

  // Extract zip
  try {
    execSync(`unzip -o "${zipPath}" -d "${TMP_DIR}"`, { stdio: 'pipe' });
  } catch (err) {
    console.error('[geo-seed] Failed to unzip cities1000.zip:', err.message);
    return;
  }

  const txtPath = path.join(TMP_DIR, 'cities1000.txt');
  if (!fs.existsSync(txtPath)) {
    console.error('[geo-seed] cities1000.txt not found after extraction');
    return;
  }

  const insert = db.prepare(`
    INSERT OR IGNORE INTO geo_places
      (geo_id, name, ascii_name, level, parent_geo_id, lat, lng, population, timezone, geonames_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Determine level from GeoNames feature code
  function cityLevel(featureCode, population) {
    if (!featureCode) return 'city';
    const code = featureCode.toUpperCase();
    if (code === 'PPLC' || code === 'PPLA') return 'city';
    if (code === 'PPLA2' || code === 'PPLA3' || code === 'PPLA4') return 'city';
    if (population >= 50000) return 'city';
    return 'town';
  }

  let total = 0;
  let batch = [];

  const insertBatch = db.transaction((rows) => {
    for (const r of rows) insert.run(...r);
  });

  await readLines(txtPath, (line) => {
    if (!line.trim()) return;
    const parts = line.split('\t');
    if (parts.length < 19) return;

    const geonamesId = parseInt(parts[0], 10);
    const name = parts[1];
    const asciiName = parts[2];
    const lat = parseFloat(parts[4]);
    const lng = parseFloat(parts[5]);
    const featureCode = parts[7];
    const countryCode = parts[8];
    const admin1Code = parts[10];
    const population = parseInt(parts[14], 10) || 0;
    const timezone = parts[17];

    if (!geonamesId || !name || !countryCode) return;

    const geoId = `geonames-${geonamesId}`;
    const level = cityLevel(featureCode, population);
    const parentGeoId = admin1Code ? `${countryCode}-${admin1Code}` : countryCode;

    batch.push([geoId, name, asciiName || name, level, parentGeoId, lat, lng, population, timezone || null, geonamesId]);
    total++;

    if (batch.length >= 5000) {
      insertBatch(batch);
      batch = [];
      if (total % 10000 === 0) {
        console.log(`[geo-seed] Cities progress: ${total.toLocaleString()} records imported...`);
      }
    }
  });

  if (batch.length) insertBatch(batch);
  console.log(`[geo-seed] Cities/towns done (${total.toLocaleString()} total)`);
}

// ─── Main entry point ────────────────────────────────────────────────────────

async function seedGeoPlaces(db) {
  // Check if already seeded
  const { count } = db.prepare('SELECT COUNT(*) as count FROM geo_places').get();
  if (count > 0) {
    console.log(`[geo-seed] geo_places already has ${count} rows — skipping seed`);
    return;
  }

  console.log('[geo-seed] Starting geographic database seed...');
  fs.mkdirSync(TMP_DIR, { recursive: true });

  // Continents (hardcoded, always succeeds)
  try { seedContinents(db); } catch (err) { console.error('[geo-seed] Continents error:', err.message); }

  // Countries
  try { await seedCountries(db); } catch (err) { console.error('[geo-seed] Countries error:', err.message); }

  // Country polygons
  try { await seedCountryPolygons(db); } catch (err) { console.error('[geo-seed] Country polygons error:', err.message); }

  // US states (hardcoded, always succeeds)
  try { seedUSStates(db); } catch (err) { console.error('[geo-seed] US states error:', err.message); }

  // World admin1
  try { await seedAdmin1(db); } catch (err) { console.error('[geo-seed] Admin1 error:', err.message); }

  // Cities
  try { await seedCities(db); } catch (err) { console.error('[geo-seed] Cities error:', err.message); }

  console.log('[geo-seed] Geographic database seed complete!');
}

module.exports = { seedGeoPlaces };
