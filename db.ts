import Database from 'better-sqlite3';

const db = new Database('contacts.db');

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    company TEXT,
    notes TEXT,
    address TEXT,
    google_resource_name TEXT, -- Stores the resourceName from Google People API
    last_synced_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Migration: Add address column if it doesn't exist (for existing databases)
try {
  db.exec('ALTER TABLE contacts ADD COLUMN address TEXT');
} catch (error) {
  // Column likely already exists, ignore error
}

// Migration: Add avatar column if it doesn't exist
try {
  db.exec('ALTER TABLE contacts ADD COLUMN avatar TEXT');
} catch (error) {
  // Column likely already exists, ignore error
}

// Migration: Add detailed address columns
try { db.exec('ALTER TABLE contacts ADD COLUMN street TEXT'); } catch (e) {}
try { db.exec('ALTER TABLE contacts ADD COLUMN city TEXT'); } catch (e) {}
try { db.exec('ALTER TABLE contacts ADD COLUMN state TEXT'); } catch (e) {}
try { db.exec('ALTER TABLE contacts ADD COLUMN zip TEXT'); } catch (e) {}

export default db;
