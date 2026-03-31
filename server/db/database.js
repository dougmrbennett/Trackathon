const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../../data/trackathon.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Run schema (creates tables if they don't exist)
const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
db.exec(schema);

// Migrations for existing databases (ALTER TABLE IF NOT EXISTS not supported in SQLite)
const migrations = [
  'ALTER TABLE master_list_items ADD COLUMN geo_type TEXT',
  'ALTER TABLE master_list_items ADD COLUMN geo_id TEXT',
];
for (const migration of migrations) {
  try { db.exec(migration); } catch (e) { /* column already exists */ }
}

// Migration: add geo_place_id to master_list_items if it doesn't exist yet
try {
  db.exec('ALTER TABLE master_list_items ADD COLUMN geo_place_id TEXT REFERENCES geo_places(geo_id)');
} catch (_) {
  // Column already exists — ignore
}

// Trigger geo_places seed asynchronously on startup (non-blocking)
setImmediate(async () => {
  try {
    const { seedGeoPlaces } = require('./seed-geo-places');
    await seedGeoPlaces(db);
  } catch (err) {
    console.error('[geo-seed] Fatal error during seed:', err.message);
  }
});

module.exports = db;
