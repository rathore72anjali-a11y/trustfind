const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return null;
}

async function loadUser(userId) {
  const rows = await query(
    `SELECT id, public_id, email, phone, full_name, role, email_verified, is_active, locale,
            privacy_hide_email, privacy_hide_phone, token_version, two_factor_enabled
     FROM users WHERE id = ? AND deleted_at IS NULL`,
    [userId]
  );
  return rows[0] || null;
}

/**
 * A token stays valid only while its `ver` claim matches the user's current
 * counter. Logout increments the counter, which invalidates every token issued
 * beforehand — unlike a timestamp comparison, this cannot be defeated by two
 * events landing in the same second.
 */
function isRevoked(payload, user) {
  const issued = Number(payload.ver) || 0;
  const current = Number(user.token_version) || 0;
  return issued !== current;
}

/**
 * Only session tokens are accepted by the auth middleware. The short-lived 2FA
 * challenge is signed with the same secret but carries an audience and scope,
 * and must never be usable as a session.
 */
function isSessionToken(payload) {
  return !payload.aud && !payload.scope;
}

function signTwoFactorChallenge(userId) {
  return jwt.sign({ sub: userId, scope: 'login_2fa' }, config.jwtSecret, {
    expiresIn: `${config.twoFactorChallengeMinutes}m`,
    audience: 'trustfind-2fa'
  });
}

function verifyTwoFactorChallenge(token) {
  const payload = jwt.verify(String(token || ''), config.jwtSecret, { audience: 'trustfind-2fa' });
  if (payload.scope !== 'login_2fa') throw new Error('Unexpected challenge scope.');
  return payload;
}

async function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (!isSessionToken(payload)) return next();
    const user = await loadUser(payload.sub);
    if (user && user.is_active && !isRevoked(payload, user)) req.user = user;
  } catch {
    // ignore invalid tokens for optional routes
  }
  next();
}

async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: 'Please sign in to continue.' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (!isSessionToken(payload)) {
      return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    }
    const user = await loadUser(payload.sub);
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Account is inactive or not found.' });
    }
    if (isRevoked(payload, user)) {
      return res.status(401).json({ error: 'You signed out. Please sign in again.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do that.' });
    }
    next();
  };
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, ver: Number(user.token_version) || 0 },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.public_id || user.id,
    numericId: user.id,
    email: user.email,
    phone: user.phone || null,
    fullName: user.full_name,
    role: user.role,
    emailVerified: Boolean(user.email_verified),
    twoFactorEnabled: Boolean(user.two_factor_enabled),
    locale: user.locale || 'en',
    privacyHideEmail: user.privacy_hide_email === undefined ? true : Boolean(user.privacy_hide_email),
    privacyHidePhone: user.privacy_hide_phone === undefined ? true : Boolean(user.privacy_hide_phone)
  };
}

module.exports = {
  optionalAuth,
  requireAuth,
  requireRoles,
  signToken,
  signTwoFactorChallenge,
  verifyTwoFactorChallenge,
  publicUser
};
