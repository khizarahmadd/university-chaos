const { rateLimit } = require('express-rate-limit');

const limiter = (minutes, limit, message, extra = {}) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ success: false, message }),
    ...extra,
  });

module.exports = {
  // Protects the server from one client flooding it.
  apiLimiter: limiter(1, 1500, 'Too many requests. Please slow down.'),
  // Only FAILED logins count: a whole lab behind one IP can still log in, but
  // guessing passwords stops after 20 tries.
  loginLimiter: limiter(15, 20, 'Too many failed login attempts. Please try again in 15 minutes.',
    { skipSuccessfulRequests: true }),
  // Counted per student, not per IP (runs after protect).
  registrationLimiter: limiter(1, 30, 'Too many registration requests. Please wait a minute.',
    { keyGenerator: (req) => `user-${req.user._id}` }),
  verifyLimiter: limiter(1, 100, 'Too many verification requests. Please wait a minute.'),
};
