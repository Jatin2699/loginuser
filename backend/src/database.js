const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const crypto = require('crypto');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../data/loginuser.db');
let db;

// Simple SHA-256 hash — swap for bcrypt in production
function hashPassword(plain) {
  return crypto.createHash('sha256').update(plain + 'loginuser_salt').digest('hex');
}

function verifyPassword(plain, hashed) {
  return hashPassword(plain) === hashed;
}

function initDB(callback) {
  const fs = require('fs');
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) { console.error('Failed to connect to SQLite:', err.message); process.exit(1); }
    console.log(`✅ Connected to SQLite: ${DB_PATH}`);
  });

  db.serialize(() => {
    db.run('PRAGMA journal_mode=WAL');
    db.run('PRAGMA foreign_keys=ON');

    db.run(`CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      email      TEXT UNIQUE NOT NULL,
      role       TEXT DEFAULT 'user' CHECK(role IN ('user','admin')),
      password   TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS activity_log (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      actor     TEXT NOT NULL,
      method    TEXT NOT NULL,
      path      TEXT NOT NULL,
      status    INTEGER,
      body      TEXT,
      timestamp TEXT NOT NULL
    )`);

    db.run('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
    db.run('CREATE INDEX IF NOT EXISTS idx_log_timestamp ON activity_log(timestamp DESC)', () => {
      db.get('SELECT id FROM users WHERE email = ?', ['admin@loginuser.dev'], (err, row) => {
        if (!row) {
          db.run(
            'INSERT INTO users (name, email, role, password, created_at) VALUES (?, ?, ?, ?, ?)',
            ['Admin', 'admin@loginuser.dev', 'admin', hashPassword('admin123'), new Date().toISOString()],
            () => console.log('✅ Default admin seeded  →  admin@loginuser.dev / admin123')
          );
        }
        console.log('✅ Database ready');
        if (callback) callback();
      });
    });
  });
}

function getDB() { return db; }
module.exports = { initDB, getDB, hashPassword, verifyPassword };
