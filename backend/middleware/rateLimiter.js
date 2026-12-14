const { rateLimit } = require('express-rate-limit');

const buildLimiter = ({ windowMs, max, message, skip }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skip || (() => process.env.DISABLE_RATE_LIMIT === 'true'),
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

/**
 * Factory creating per-app rate limiters so tests can isolate stores or override limits.
 */
const createAuthLimiters = (overrides = {}) => ({
  loginLimiter: buildLimiter({
    windowMs: overrides.loginWindowMs || 15 * 60 * 1000,
    max: overrides.loginMax || Number(process.env.RATE_LIMIT_LOGIN_MAX) || 10,
    message: 'Too many login attempts. Please try again in 15 minutes.',
    skip: overrides.skip,
  }),
  registerLimiter: buildLimiter({
    windowMs: overrides.registerWindowMs || 15 * 60 * 1000,
    max: overrides.registerMax || Number(process.env.RATE_LIMIT_REGISTER_MAX) || 10,
    message: 'Too many registration attempts. Please try again later.',
    skip: overrides.skip,
  }),
  passwordResetLimiter: buildLimiter({
    windowMs: overrides.resetWindowMs || 15 * 60 * 1000,
    max: overrides.resetMax || Number(process.env.RATE_LIMIT_RESET_MAX) || 5,
    message: 'Too many password reset requests. Please try again in 15 minutes.',
    skip: overrides.skip,
  }),
  refreshLimiter: buildLimiter({
    windowMs: overrides.refreshWindowMs || 15 * 60 * 1000,
    max: overrides.refreshMax || Number(process.env.RATE_LIMIT_REFRESH_MAX) || 30,
    message: 'Too many session refresh requests. Please slow down.',
    skip: overrides.skip,
  }),
  accountActionLimiter: buildLimiter({
    windowMs: overrides.accountWindowMs || 15 * 60 * 1000,
    max: overrides.accountMax || Number(process.env.RATE_LIMIT_ACCOUNT_MAX) || 10,
    message: 'Too many sensitive account requests. Please try again later.',
    skip: overrides.skip,
  }),
});

module.exports = { createAuthLimiters };
