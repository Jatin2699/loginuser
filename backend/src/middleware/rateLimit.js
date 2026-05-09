/**
 * middleware/rateLimit.js
 * Simple in-memory rate limiter — no Redis dependency needed for demo.
 * Sliding window: tracks requests per IP per window.
 */

const store = new Map(); // ip -> [timestamps]

function rateLimit({ windowMs = 60_000, max = 100, message = 'Too many requests' } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Get existing timestamps for this IP, prune old ones
    const timestamps = (store.get(ip) || []).filter(t => t > windowStart);
    timestamps.push(now);
    store.set(ip, timestamps);

    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - timestamps.length));
    res.setHeader('X-RateLimit-Reset', Math.ceil((windowStart + windowMs) / 1000));

    if (timestamps.length > max) {
      return res.status(429).json({ error: message });
    }
    next();
  };
}

// Aggressive limiter for auth endpoints
const authLimiter = rateLimit({ windowMs: 15 * 60_000, max: 20, message: 'Too many login attempts. Try again in 15 minutes.' });

// General API limiter
const apiLimiter = rateLimit({ windowMs: 60_000, max: 120 });

// Cleanup old entries every 5 minutes to prevent memory leak
setInterval(() => {
  const cutoff = Date.now() - 15 * 60_000;
  for (const [ip, timestamps] of store.entries()) {
    const fresh = timestamps.filter(t => t > cutoff);
    if (fresh.length === 0) store.delete(ip);
    else store.set(ip, fresh);
  }
}, 5 * 60_000);

module.exports = { rateLimit, authLimiter, apiLimiter };
