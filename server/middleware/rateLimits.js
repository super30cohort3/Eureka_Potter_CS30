const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { aiRateLimit, authRateLimit, resumeRateLimit } = require('../config/env');

const shared = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { code: 'rate_limited', detail: 'Too many requests. Try again in a few minutes.' },
};

const authLimiter = rateLimit({
  ...shared,
  limit: authRateLimit,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
});

// Runs after requireAuth, so each user has their own allowance.
const aiLimiter = rateLimit({ ...shared, limit: aiRateLimit, keyGenerator: (req) => req.user.id });

// Reading a file is the heaviest thing the server does itself.
const resumeLimiter = rateLimit({ ...shared, limit: resumeRateLimit, keyGenerator: (req) => req.user.id });

module.exports = { authLimiter, aiLimiter, resumeLimiter };
