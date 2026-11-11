const rateLimit = require('express-rate-limit');
const config = require('../config');

/**
 * Tight limiter for credential-handling endpoints (login, register, password
 * reset, OTP). The global limiter is deliberately loose for normal browsing, so
 * without this an attacker could brute-force passwords or enumerate reset
 * tokens at full speed.
 */
const authLimiter = rateLimit({
  windowMs: config.authRateLimitWindowMs,
  max: config.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  // Only count failures against the budget so a legitimate user who signs in
  // repeatedly is not locked out.
  skipSuccessfulRequests: true,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' }
});

module.exports = { authLimiter };