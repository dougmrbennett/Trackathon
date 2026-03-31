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

// Migrations: add columns that may not exist in older databases
const migrations = [
  'ALTER TABLE master_list_items ADD COLUMN geo_type TEXT',
  'ALTER TABLE master_list_items ADD COLUMN geo_id TEXT',
];
for (const sql of migrations) {
  try { db.exec(sql); } catch (_) { /* column already exists, safe to ignore */ }
}

module.exports = db;
