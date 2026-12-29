const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'buzzreach.db');

function init() {
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      company TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      whatsapp_token TEXT DEFAULT '',
      phone_number_id TEXT DEFAULT '',
      waba_id TEXT DEFAULT '',
      webhook_verify_token TEXT DEFAULT 'buzzreach_verify',
      business_name TEXT DEFAULT 'BuzzReach',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE NOT NULL,
      name TEXT DEFAULT '',
      email TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      notes TEXT DEFAULT '',
      opted_in INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS contact_segments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      filter_json TEXT DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT DEFAULT 'MARKETING',
      language TEXT DEFAULT 'en',
      header_type TEXT DEFAULT 'NONE',
      header_text TEXT DEFAULT '',
      body TEXT NOT NULL,
      footer TEXT DEFAULT '',
      buttons_json TEXT DEFAULT '[]',
      meta_template_id TEXT DEFAULT '',
      status TEXT DEFAULT 'DRAFT',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      template_id INTEGER REFERENCES templates(id),
      segment_filter TEXT DEFAULT '',
      status TEXT DEFAULT 'DRAFT',
      scheduled_at DATETIME DEFAULT NULL,
      total_recipients INTEGER DEFAULT 0,
      sent_count INTEGER DEFAULT 0,
      delivered_count INTEGER DEFAULT 0,
      read_count INTEGER DEFAULT 0,
      failed_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS campaign_recipients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE,
      contact_id INTEGER REFERENCES contacts(id),
      phone TEXT NOT NULL,
      status TEXT DEFAULT 'PENDING',
      message_id TEXT DEFAULT '',
      sent_at DATETIME DEFAULT NULL,
      delivered_at DATETIME DEFAULT NULL,
      read_at DATETIME DEFAULT NULL,
      error TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER REFERENCES contacts(id),
      phone TEXT NOT NULL,
      direction TEXT NOT NULL,
      type TEXT DEFAULT 'text',
      body TEXT DEFAULT '',
      media_url TEXT DEFAULT '',
      wa_message_id TEXT DEFAULT '',
      status TEXT DEFAULT 'sent',
      campaign_id INTEGER DEFAULT NULL,
      assigned_to INTEGER DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER UNIQUE REFERENCES contacts(id),
      phone TEXT UNIQUE NOT NULL,
      last_message TEXT DEFAULT '',
      last_message_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      unread_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'open',
      assigned_to INTEGER DEFAULT NULL
    );

    INSERT OR IGNORE INTO settings (id) VALUES (1);
  `);

  // Create default admin if not exists
  const admin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@buzzreach.io');
  if (!admin) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (email, password, name, company) VALUES (?, ?, ?, ?)').run(
      'admin@buzzreach.io', hash, 'Admin', 'BuzzReach'
    );
  }

  return db;
}

module.exports = { init, DB_PATH };
