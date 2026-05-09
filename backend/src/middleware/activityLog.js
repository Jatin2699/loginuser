/**
 * middleware/activityLog.js
 * Records POST/PUT/DELETE actions into an `activity_log` table.
 * GET requests are not logged to keep the table lean.
 */

const { getDB } = require('../database');

function activityLog(req, res, next) {
  const skip = req.method === 'GET' || req.path === '/health';
  if (skip) return next();

  // Capture original json() to intercept the status code after response
  const originalJson = res.json.bind(res);
  res.json = function (body) {
    const db = getDB();
    if (db) {
      const actor = req.userEmail || 'anonymous';
      const entry = {
        actor,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        body: JSON.stringify(req.body || {}),
        timestamp: new Date().toISOString()
      };
      db.run(
        'INSERT INTO activity_log (actor, method, path, status, body, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
        [entry.actor, entry.method, entry.path, entry.status, entry.body, entry.timestamp],
        (err) => { if (err) console.error('Activity log error:', err.message); }
      );
    }
    return originalJson(body);
  };

  next();
}

module.exports = { activityLog };
