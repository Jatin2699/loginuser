const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { initDB, getDB, hashPassword, verifyPassword } = require('./database');
const { authMiddleware } = require('./middleware/auth');
const { activityLog } = require('./middleware/activityLog');
const { authLimiter, apiLimiter } = require('./middleware/rateLimit');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Global Middleware ─────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(morgan('combined'));
app.use(express.json({ limit: '10kb' }));
app.use(apiLimiter);
app.use(activityLog);

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  const db = getDB();
  db.get('SELECT COUNT(*) as users FROM users', [], (err, row) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()) + 's',
      users: err ? 'unknown' : row.users
    });
  });
});

// ── Auth ──────────────────────────────────────────────────────────────────────
app.post('/auth/login', authLimiter, (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password are required' });

  const db = getDB();
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row || !verifyPassword(password, row.password))
      return res.status(401).json({ error: 'Invalid credentials' });

    const { password: _, ...user } = row;
    const token = Buffer.from(`${row.id}:${row.email}:${Date.now()}`).toString('base64');
    res.json({ user, token });
  });
});

// ── Users CRUD (protected) ────────────────────────────────────────────────────
app.get('/user', authMiddleware, (req, res) => {
  const db = getDB();
  const { search, role, limit = 100, offset = 0 } = req.query;
  let sql = 'SELECT id, name, email, role, created_at FROM users';
  const params = [];
  const where = [];

  if (search) { where.push('(name LIKE ? OR email LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  if (role)   { where.push('role = ?'); params.push(role); }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/user/:id', authMiddleware, (req, res) => {
  const db = getDB();
  db.get('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'User not found' });
    res.json(row);
  });
});

app.post('/user', authMiddleware, (req, res) => {
  const { name, email, role = 'user', password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'name, email, and password are required' });
  if (!['user', 'admin'].includes(role))
    return res.status(400).json({ error: 'role must be "user" or "admin"' });

  const db = getDB();
  const created_at = new Date().toISOString();
  const hashedPw = hashPassword(password);

  db.run(
    'INSERT INTO users (name, email, role, password, created_at) VALUES (?, ?, ?, ?, ?)',
    [name.trim(), email.toLowerCase().trim(), role, hashedPw, created_at],
    function (err) {
      if (err) {
        if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already exists' });
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({ id: this.lastID, name, email, role, created_at });
    }
  );
});

app.put('/user/:id', authMiddleware, (req, res) => {
  const { name, email, role, password } = req.body;
  const db = getDB();

  // Build dynamic update
  const fields = [];
  const params = [];
  if (name)     { fields.push('name = ?');     params.push(name.trim()); }
  if (email)    { fields.push('email = ?');    params.push(email.toLowerCase().trim()); }
  if (role)     { fields.push('role = ?');     params.push(role); }
  if (password) { fields.push('password = ?'); params.push(hashPassword(password)); }

  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });
  params.push(req.params.id);

  db.run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'User not found' });

    db.get('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [req.params.id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(row);
    });
  });
});

app.delete('/user/:id', authMiddleware, (req, res) => {
  const db = getDB();
  db.run('DELETE FROM users WHERE id = ?', [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted', id: parseInt(req.params.id) });
  });
});

// ── Activity Log ──────────────────────────────────────────────────────────────
app.get('/activity', authMiddleware, (req, res) => {
  const db = getDB();
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  db.all(
    'SELECT * FROM activity_log ORDER BY timestamp DESC LIMIT ?',
    [limit],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// ── Stats ──────────────────────────────────────────────────────────────────────
app.get('/stats', authMiddleware, (req, res) => {
  const db = getDB();
  db.get(`
    SELECT
      (SELECT COUNT(*) FROM users) as total_users,
      (SELECT COUNT(*) FROM users WHERE role = 'admin') as admins,
      (SELECT COUNT(*) FROM users WHERE role = 'user') as regular_users,
      (SELECT COUNT(*) FROM activity_log) as total_actions,
      (SELECT COUNT(*) FROM activity_log WHERE date(timestamp) = date('now')) as actions_today
  `, [], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row);
  });
});

// ── 404 catch-all ─────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: `Route ${req.method} ${req.path} not found` }));

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
initDB(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ LoginUser API running on port ${PORT}`);
    console.log(`   Health: http://localhost:${PORT}/health`);
  });
});
