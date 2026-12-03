const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { db, DATA_DIR } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_DAYS = 30;
const PHOTO_DIR = path.join(DATA_DIR, 'fotos');

app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Utilidades ----------
const STATUSES = ['Recibido', 'En diagnóstico', 'Esperando aprobación', 'En reparación', 'Listo para entrega', 'Entregado'];

function getCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function publicUser(u) {
  return { id: u.id, username: u.username, name: u.name, role: u.role, active: !!u.active, must_change_password: !!u.must_change_password, created_at: u.created_at };
}

function auth(req, res, next) {
  const token = getCookie(req, 'sid');
  if (!token) return res.status(401).json({ error: 'No autenticado' });
  const row = db.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ? AND u.active = 1`
  ).get(token, Date.now());
  if (!row) return res.status(401).json({ error: 'Sesión expirada' });
  req.user = row;
  req.token = token;
  next();
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Solo administradores' });
  next();
}

const clean = (v, max = 500) => (v === undefined || v === null ? null : String(v).trim().slice(0, max) || null);
const cleanInt = (v) => { const n = parseInt(String(v ?? '').replace(/\D/g, ''), 10); return Number.isFinite(n) ? n : null; };

function parseReception(r) {
  if (!r) return r;
  return { ...r, inventory: JSON.parse(r.inventory || '{}'), damages: JSON.parse(r.damages || '[]') };
}

// ---------- Autenticación ----------
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(String(username || '').trim());
  if (!u || !u.active || !bcrypt.compareSync(String(password || ''), u.password_hash)) {
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .run(token, u.id, Date.now() + SESSION_DAYS * 864e5);
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`);
  res.json({ user: publicUser(u) });
});

app.post('/api/logout', auth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

app.post('/api/me/password', auth, (req, res) => {
  const { current, next: newPass } = req.body || {};
  if (!bcrypt.compareSync(String(current || ''), req.user.password_hash)) return res.status(400).json({ error: 'La contraseña actual no es correcta' });
  if (!newPass || String(newPass).length < 6) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(bcrypt.hashSync(String(newPass), 10), req.user.id);
  res.json({ ok: true });
});

// ---------- Usuarios (solo admin) ----------
app.get('/api/users', auth, adminOnly, (req, res) => {
  res.json(db.prepare('SELECT * FROM users ORDER BY name').all().map(publicUser));
});

app.post('/api/users', auth, adminOnly, (req, res) => {
  const username = clean(req.body.username, 50)?.toLowerCase();
  const name = clean(req.body.name, 100);
  const password = String(req.body.password || '');
  const role = req.body.role === 'admin' ? 'admin' : 'usuario';
  if (!username || !name) return res.status(400).json({ error: 'Nombre y usuario son obligatorios' });
  if (!/^[a-z0-9._-]+$/.test(username)) return res.status(400).json({ error: 'El usuario solo puede tener letras, números, punto, guion' });
  if (password.length < 6) return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
  try {
    const r = db.prepare('INSERT INTO users (username, name, password_hash, role, must_change_password) VALUES (?, ?, ?, ?, 1)')
      .run(username, name, bcrypt.hashSync(password, 10), role);
    res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(r.lastInsertRowid)));
  } catch {
    res.status(400).json({ error: 'Ese nombre de usuario ya existe' });
  }
});

app.put('/api/users/:id', auth, adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!u) return res.status(404).json({ error: 'No encontrado' });
  const name = clean(req.body.name, 100) || u.name;
  const role = req.body.role ? (req.body.role === 'admin' ? 'admin' : 'usuario') : u.role;
  const active = req.body.active === undefined ? u.active : (req.body.active ? 1 : 0);
  if (id === req.user.id && (role !== 'admin' || !active)) return res.status(400).json({ error: 'No puedes quitarte permisos ni desactivarte a ti mismo' });
  db.prepare('UPDATE users SET name = ?, role = ?, active = ? WHERE id = ?').run(name, role, active, id);
  if (req.body.password) {
    if (String(req.body.password).length < 6) return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(bcrypt.hashSync(String(req.body.password), 10), id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  }
  if (!active) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)));
});

// ---------- Recepciones ----------
const REC_FIELDS = ['client_name', 'client_rut', 'client_phone', 'client_email', 'plate', 'brand', 'model', 'year', 'color', 'vin', 'reason', 'observations', 'estimated_delivery'];

function readReceptionBody(b) {
  const out = {};
  for (const f of REC_FIELDS) out[f] = clean(b[f], f === 'reason' || f === 'observations' ? 5000 : 200);
  if (out.plate) out.plate = out.plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
  out.mileage = cleanInt(b.mileage);
  out.budget = cleanInt(b.budget);
  out.fuel = Math.max(0, Math.min(100, parseInt(b.fuel, 10) || 0));
  out.inventory = JSON.stringify(b.inventory && typeof b.inventory === 'object' ? b.inventory : {});
  out.damages = JSON.stringify(Array.isArray(b.damages) ? b.damages.slice(0, 100) : []);
  return out;
}

app.get('/api/stats', auth, (req, res) => {
  const byStatus = db.prepare('SELECT status, COUNT(*) AS n FROM receptions GROUP BY status').all();
  const today = db.prepare("SELECT COUNT(*) AS n FROM receptions WHERE date(created_at) = date('now','localtime')").get().n;
  res.json({ byStatus, today, statuses: STATUSES });
});

app.get('/api/receptions', auth, (req, res) => {
  const q = String(req.query.q || '').trim();
  const status = String(req.query.status || '');
  const where = [];
  const params = [];
  if (q) {
    const like = `%${q}%`;
    const plateLike = `%${q.toUpperCase().replace(/[^A-Z0-9]/g, '')}%`;
    where.push('(r.plate LIKE ? OR r.client_name LIKE ? OR r.client_rut LIKE ? OR r.client_phone LIKE ? OR r.brand LIKE ? OR r.model LIKE ? OR CAST(r.id AS TEXT) = ?)');
    params.push(plateLike, like, like, like, like, like, q.replace(/^#/, ''));
  }
  if (status === 'activos') where.push("r.status != 'Entregado'");
  else if (status) { where.push('r.status = ?'); params.push(status); }
  const sql = `SELECT r.id, r.created_at, r.plate, r.brand, r.model, r.year, r.color, r.client_name, r.client_phone, r.status, r.estimated_delivery,
                 (SELECT filename FROM photos p WHERE p.reception_id = r.id ORDER BY p.id LIMIT 1) AS thumb
               FROM receptions r ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY r.id DESC LIMIT 200`;
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/receptions/:id', auth, (req, res) => {
  const r = db.prepare(`SELECT r.*, u.name AS created_by_name FROM receptions r LEFT JOIN users u ON u.id = r.created_by WHERE r.id = ?`).get(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'No encontrada' });
  const photos = db.prepare('SELECT id, filename, created_at FROM photos WHERE reception_id = ? ORDER BY id').all(r.id);
  const log = db.prepare(`SELECT l.*, u.name AS user_name FROM status_log l LEFT JOIN users u ON u.id = l.user_id WHERE reception_id = ? ORDER BY l.id`).all(r.id);
  const history = db.prepare('SELECT id, created_at, status, reason, mileage FROM receptions WHERE plate = ? AND id != ? ORDER BY id DESC').all(r.plate, r.id);
  res.json({ ...parseReception(r), photos, log, history });
});

// Autocompletar con la última recepción de esa patente
app.get('/api/vehicle/:plate', auth, (req, res) => {
  const plate = String(req.params.plate).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const r = db.prepare(`SELECT client_name, client_rut, client_phone, client_email, brand, model, year, color, vin, mileage
                        FROM receptions WHERE plate = ? ORDER BY id DESC LIMIT 1`).get(plate);
  res.json(r || null);
});

app.post('/api/receptions', auth, (req, res) => {
  const d = readReceptionBody(req.body || {});
  if (!d.plate || !d.client_name) return res.status(400).json({ error: 'Patente y nombre del cliente son obligatorios' });
  const sig = typeof req.body.signature === 'string' && req.body.signature.startsWith('data:image/') ? req.body.signature : null;
  const r = db.prepare(`INSERT INTO receptions (created_by, ${REC_FIELDS.join(', ')}, mileage, budget, fuel, inventory, damages, signature)
                        VALUES (?, ${REC_FIELDS.map(() => '?').join(', ')}, ?, ?, ?, ?, ?, ?)`)
    .run(req.user.id, ...REC_FIELDS.map((f) => d[f]), d.mileage, d.budget, d.fuel, d.inventory, d.damages, sig);
  db.prepare('INSERT INTO status_log (reception_id, status, user_id) VALUES (?, ?, ?)').run(r.lastInsertRowid, 'Recibido', req.user.id);
  res.json({ id: Number(r.lastInsertRowid) });
});

app.put('/api/receptions/:id', auth, (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare('SELECT id FROM receptions WHERE id = ?').get(id)) return res.status(404).json({ error: 'No encontrada' });
  const d = readReceptionBody(req.body || {});
  if (!d.plate || !d.client_name) return res.status(400).json({ error: 'Patente y nombre del cliente son obligatorios' });
  db.prepare(`UPDATE receptions SET ${REC_FIELDS.map((f) => f + ' = ?').join(', ')}, mileage = ?, budget = ?, fuel = ?, inventory = ?, damages = ?,
              updated_at = datetime('now','localtime') WHERE id = ?`)
    .run(...REC_FIELDS.map((f) => d[f]), d.mileage, d.budget, d.fuel, d.inventory, d.damages, id);
  if (typeof req.body.signature === 'string' && req.body.signature.startsWith('data:image/')) {
    db.prepare('UPDATE receptions SET signature = ? WHERE id = ?').run(req.body.signature, id);
  }
  res.json({ ok: true });
});

app.post('/api/receptions/:id/status', auth, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '');
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Estado no válido' });
  const r = db.prepare("UPDATE receptions SET status = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(status, id);
  if (!r.changes) return res.status(404).json({ error: 'No encontrada' });
  db.prepare('INSERT INTO status_log (reception_id, status, note, user_id) VALUES (?, ?, ?, ?)').run(id, status, clean(req.body.note, 1000), req.user.id);
  res.json({ ok: true });
});

app.delete('/api/receptions/:id', auth, adminOnly, (req, res) => {
  const id = Number(req.params.id);
  for (const p of db.prepare('SELECT filename FROM photos WHERE reception_id = ?').all(id)) {
    fs.rm(path.join(PHOTO_DIR, p.filename), () => {});
  }
  db.prepare('DELETE FROM receptions WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- Fotos ----------
app.post('/api/receptions/:id/photos', auth, (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare('SELECT id FROM receptions WHERE id = ?').get(id)) return res.status(404).json({ error: 'No encontrada' });
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(req.body.data || ''));
  if (!m) return res.status(400).json({ error: 'Imagen no válida' });
  const filename = `${id}-${crypto.randomBytes(8).toString('hex')}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  fs.writeFileSync(path.join(PHOTO_DIR, filename), Buffer.from(m[2], 'base64'));
  const r = db.prepare('INSERT INTO photos (reception_id, filename) VALUES (?, ?)').run(id, filename);
  res.json({ id: Number(r.lastInsertRowid), filename });
});

app.delete('/api/photos/:id', auth, (req, res) => {
  const p = db.prepare('SELECT * FROM photos WHERE id = ?').get(Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'No encontrada' });
  fs.rm(path.join(PHOTO_DIR, p.filename), () => {});
  db.prepare('DELETE FROM photos WHERE id = ?').run(p.id);
  res.json({ ok: true });
});

app.get('/fotos/:file', auth, (req, res) => {
  const file = path.basename(req.params.file);
  res.sendFile(path.join(PHOTO_DIR, file), (err) => err && res.status(404).end());
});

app.get('/api/statuses', (req, res) => res.json(STATUSES));

app.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(require('os').networkInterfaces()).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log('');
  console.log('==============================================');
  console.log('   MTC Garage - App de recepción funcionando');
  console.log('==============================================');
  console.log(`   En este computador:  http://localhost:${PORT}`);
  for (const ip of ips) console.log(`   En los celulares:    http://${ip}:${PORT}`);
  console.log('');
  console.log('   (Los celulares deben estar en el WiFi del taller)');
  console.log('   No cierres esta ventana mientras se use la app.');
  console.log('==============================================');
});
