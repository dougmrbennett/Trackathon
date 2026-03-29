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

// Run schema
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

// Seed geo hierarchy if empty
const geoCount = db.prepare('SELECT COUNT(*) as count FROM geo_hierarchy').get().count;
if (geoCount === 0) {
  try {
    require('./seed-geo')(db);
    console.log('Geo hierarchy seeded successfully');
  } catch (e) {
    console.error('Failed to seed geo hierarchy:', e.message);
  }
}

module.exports = db;
