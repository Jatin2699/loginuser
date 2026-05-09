/**
 * middleware/auth.js
 * Verifies the base64 token issued at login.
 * In production, replace with proper JWT (jsonwebtoken package).
 */

function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf8');
    const [id, email] = decoded.split(':');
    if (!id || !email) throw new Error('Bad token structure');
    req.userId = parseInt(id);
    req.userEmail = email;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = { authMiddleware };
