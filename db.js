// Base de datos SQLite (incluida en Node.js 22+)
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(path.join(DATA_DIR, 'fotos'), { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'taller.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'usuario',        -- 'admin' | 'usuario'
  active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS receptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  created_by INTEGER REFERENCES users(id),
  client_name TEXT NOT NULL,
  client_rut TEXT,
  client_phone TEXT,
  client_email TEXT,
  plate TEXT NOT NULL,
  brand TEXT,
  model TEXT,
  year TEXT,
  color TEXT,
  vin TEXT,
  mileage INTEGER,
  fuel INTEGER DEFAULT 50,
  inventory TEXT DEFAULT '{}',
  damages TEXT DEFAULT '[]',
  reason TEXT,
  observations TEXT,
  estimated_delivery TEXT,
  budget INTEGER,
  status TEXT NOT NULL DEFAULT 'Recibido',
  signature TEXT
);
CREATE INDEX IF NOT EXISTS idx_rec_plate ON receptions(plate);
CREATE INDEX IF NOT EXISTS idx_rec_status ON receptions(status);

CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reception_id INTEGER NOT NULL REFERENCES receptions(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS status_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reception_id INTEGER NOT NULL REFERENCES receptions(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
`);

// Usuario administrador inicial
const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (count === 0) {
  const pass = process.env.ADMIN_PASSWORD || 'admin123';
  db.prepare(
    `INSERT INTO users (username, name, password_hash, role, must_change_password)
     VALUES (?, ?, ?, 'admin', 1)`
  ).run('admin', 'Administrador', bcrypt.hashSync(pass, 10));
  console.log(`Usuario inicial creado -> usuario: admin / contraseña: ${pass} (se pedirá cambiarla)`);
}

module.exports = { db, DATA_DIR };
