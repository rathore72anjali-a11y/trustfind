const express = require('express');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { query } = require('../db');
const { uuid, sha256, randomToken } = require('../utils/ids');
const { isEmail, requireFields, validatePassword } = require('../utils/validation');
const {
  requireAuth,
  signToken,
  signTwoFactorChallenge,
  verifyTwoFactorChallenge,
  publicUser
} = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { sendMail } = require('../services/mailer');
const { audit } = require('../services/audit');
const { issueOtp, verifyOtp, hasRecentVerification } = require('../services/otp');
const { notify } = require('../services/notifications');

const router = express.Router();

async function issueVerification(user) {
  const token = randomToken();
  await query(
    'INSERT INTO email_verification_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 2 DAY))',
    [user.id, sha256(token)]
  );
  const link = `${config.appPublicUrl}/verify-email?token=${token}`;
  await sendMail({
    to: user.email,
    subject: 'Verify your TrustFind email',
    text: `Hello ${user.full_name}, verify your email: ${link}`
  });
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    requireFields(req.body, ['email', 'password', 'fullName']);
    if (!isEmail(req.body.email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    validatePassword(req.body.password);
    const existing = await query('SELECT id FROM users WHERE email = ?', [req.body.email.toLowerCase().trim()]);
    if (existing.length) return res.status(409).json({ error: 'An account with this email already exists.' });
    const hash = await bcrypt.hash(req.body.password, config.bcryptRounds);
    const publicId = uuid();
    const result = await query(
      `INSERT INTO users (public_id, email, phone, password_hash, full_name, locale)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        publicId,
        req.body.email.toLowerCase().trim(),
        req.body.phone || null,
        hash,
        String(req.body.fullName).slice(0, 120),
        req.body.locale === 'hi' ? 'hi' : 'en'
      ]
    );
    await query('INSERT INTO notification_preferences (user_id) VALUES (?)', [result.insertId]);
    const user = {
      id: result.insertId,
      public_id: publicId,
      email: req.body.email.toLowerCase().trim(),
      full_name: req.body.fullName,
      role: 'user',
      email_verified: 0
    };
    await issueVerification(user);
    // Attribute the creation event to the new account so it appears in their
    // own security activity feed.
    req.user = user;
    await audit(req, 'user.register', 'user', result.insertId);
    const token = signToken(user);
    res.status(201).json({
      token,
      user: publicUser(user),
      message: 'Account created. Check email if SMTP is configured, otherwise ask an admin to verify you.'
    });
  } catch (err) {
    next(err);
  }
});

function lockMinutesLeft(lockedUntil) {
  if (!lockedUntil) return 0;
  const ms = new Date(lockedUntil).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 60000) : 0;
}

async function alertLockout(user, attempts) {
  const minutes = config.lockoutMinutes;
  await notify(user.id, {
    title: 'Sign-in blocked after repeated failures',
    body:
      `Someone entered the wrong password ${attempts} times for your account. ` +
      `Sign-in is paused for ${minutes} minutes. If this was not you, reset your password.`,
    type: 'account',
    link: '/forgot-password',
    email: true
  });
}

async function alertNewDevice(user, req, via2fa) {
  if (!config.loginAlerts) return;
  const ip = req.ip || 'unknown address';
  const agent = String(req.headers['user-agent'] || '').slice(0, 120);
  await notify(user.id, {
    title: 'New sign-in to your TrustFind account',
    body:
      `Your account was signed in from a new address (${ip})${via2fa ? ' after email verification' : ''}. ` +
      `Device: ${agent || 'unknown'}. If this was not you, reset your password immediately.`,
    type: 'account',
    link: '/settings',
    email: true
  });
}

/**
 * Shared tail of a successful sign-in: record the session, alert when the
 * address is new, and mint the JWT.
 */
async function completeLogin(user, req, res, { via2fa = false } = {}) {
  const ip = req.ip || null;
  const knownAddress = user.last_login_ip && user.last_login_ip === ip;
  await query(
    `UPDATE users SET last_login_at = NOW(), last_login_ip = ?, failed_login_attempts = 0, locked_until = NULL
     WHERE id = ?`,
    [ip, user.id]
  );
  // Attribute the audit entry to the account that actually authenticated.
  req.user = user;
  await audit(req, via2fa ? 'user.login_2fa' : 'user.login', 'user', user.id, { newAddress: !knownAddress });
  if (user.last_login_ip && !knownAddress) {
    alertNewDevice(user, req, via2fa).catch((err) => console.warn('login alert failed', err.message));
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    requireFields(req.body, ['email', 'password']);
    const rows = await query(
      'SELECT * FROM users WHERE email = ? AND deleted_at IS NULL',
      [String(req.body.email).toLowerCase().trim()]
    );
    if (!rows[0]) return res.status(401).json({ error: 'Incorrect email or password.' });
    const user = rows[0];
    if (!user.is_active) return res.status(403).json({ error: 'This account is disabled.' });

    const minutesLeft = lockMinutesLeft(user.locked_until);
    if (minutesLeft > 0) {
      return res.status(423).json({
        error: `Too many failed attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
        retryAfterMinutes: minutesLeft
      });
    }

    const ok = await bcrypt.compare(req.body.password, user.password_hash);
    if (!ok) {
      // A lock that has just expired starts a fresh budget, otherwise the next
      // single mistake would immediately re-lock the account.
      const priorAttempts = user.locked_until ? 0 : Number(user.failed_login_attempts || 0);
      const attempts = priorAttempts + 1;
      const locked = attempts >= config.lockoutMaxAttempts;
      await query(
        `UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?`,
        [attempts, locked ? new Date(Date.now() + config.lockoutMinutes * 60000) : null, user.id]
      );
      req.user = user;
      await audit(req, 'user.login_failed', 'user', user.id, { attempts, locked });
      if (locked) {
        alertLockout(user, attempts).catch((err) => console.warn('lockout alert failed', err.message));
        return res.status(423).json({
          error: `Too many failed attempts. Sign-in is paused for ${config.lockoutMinutes} minutes.`,
          retryAfterMinutes: config.lockoutMinutes
        });
      }
      const left = config.lockoutMaxAttempts - attempts;
      return res.status(401).json({
        error: `Incorrect email or password. ${left} attempt${left === 1 ? '' : 's'} left before a temporary lock.`
      });
    }

    if (Number(user.two_factor_enabled)) {
      const otp = await issueOtp(user, { purpose: 'login_2fa' });
      req.user = user;
      await audit(req, 'user.login_2fa_challenge', 'user', user.id);
      return res.json({
        twoFactorRequired: true,
        challengeToken: signTwoFactorChallenge(user.id),
        sentTo: otp.sentTo,
        expiresInMinutes: otp.expiresInMinutes,
        delivery: otp.delivery,
        devCode: otp.devCode
      });
    }

    await completeLogin(user, req, res);
  } catch (err) {
    next(err);
  }
});

router.post('/login/2fa', authLimiter, async (req, res, next) => {
  try {
    requireFields(req.body, ['challengeToken', 'code']);
    let payload;
    try {
      payload = verifyTwoFactorChallenge(req.body.challengeToken);
    } catch {
      return res.status(401).json({ error: 'This sign-in challenge expired. Enter your password again.' });
    }
    const rows = await query('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL', [payload.sub]);
    if (!rows[0] || !rows[0].is_active) {
      return res.status(401).json({ error: 'Account is inactive or not found.' });
    }
    const user = rows[0];
    const minutesLeft = lockMinutesLeft(user.locked_until);
    if (minutesLeft > 0) {
      return res.status(423).json({ error: `Account locked. Try again in ${minutesLeft} minutes.` });
    }
    const result = await verifyOtp(user.id, req.body.code, 'login_2fa');
    if (!result.ok) return res.status(400).json({ error: result.error });
    await completeLogin(user, req, res, { via2fa: true });
  } catch (err) {
    next(err);
  }
});

/**
 * Two-factor enrolment. The user proves control of the mailbox with a code
 * before 2FA is switched on, so a hijacked session cannot enable it silently.
 */
router.post('/2fa/request', requireAuth, authLimiter, async (req, res, next) => {
  try {
    const result = await issueOtp(req.user, { purpose: 'login_2fa' });
    await audit(req, 'user.2fa_request', 'user', req.user.id);
    res.json({ message: `A 6-digit code was sent to ${result.sentTo}.`, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/2fa/enable', requireAuth, authLimiter, async (req, res, next) => {
  try {
    requireFields(req.body, ['code']);
    const result = await verifyOtp(req.user.id, req.body.code, 'login_2fa');
    if (!result.ok) return res.status(400).json({ error: result.error });
    await query('UPDATE users SET two_factor_enabled = 1 WHERE id = ?', [req.user.id]);
    await audit(req, 'user.2fa_enable', 'user', req.user.id);
    res.json({ ok: true, twoFactorEnabled: true });
  } catch (err) {
    next(err);
  }
});

router.post('/2fa/disable', requireAuth, authLimiter, async (req, res, next) => {
  try {
    requireFields(req.body, ['password']);
    const rows = await query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    const ok = await bcrypt.compare(req.body.password, rows[0].password_hash);
    if (!ok) return res.status(400).json({ error: 'Password is incorrect.' });
    await query('UPDATE users SET two_factor_enabled = 0 WHERE id = ?', [req.user.id]);
    await audit(req, 'user.2fa_disable', 'user', req.user.id);
    res.json({ ok: true, twoFactorEnabled: false });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    // Invalidate every token issued up to now, not just the one presented, so a
    // leaked copy of this session cannot be replayed after signing out.
    await query('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [req.user.id]);
    await audit(req, 'user.logout', 'user', req.user.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    await query('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [req.user.id]);
    await audit(req, 'user.logout_all', 'user', req.user.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * The signed-in member's own security trail. Admin and other actors' entries
 * are never included, and metadata is omitted so private notes stay private.
 */
router.get('/activity', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT action, entity_type, entity_id, ip_address, created_at
       FROM audit_logs
       WHERE actor_id = ?
       ORDER BY id DESC
       LIMIT 25`,
      [req.user.id]
    );
    res.json({ activity: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const prefs = await query('SELECT * FROM notification_preferences WHERE user_id = ?', [req.user.id]);
    res.json({
      user: publicUser(req.user),
      preferences: prefs[0] || null,
      otpVerifiedRecently: await hasRecentVerification(req.user.id)
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Request a one-time code. The code confirms control of an email address or
 * phone number. It is never accepted as proof of ownership of an item.
 */
router.post('/otp/request', requireAuth, authLimiter, async (req, res, next) => {
  try {
    const channel = req.body.channel === 'phone' ? 'phone' : 'email';
    const result = await issueOtp(req.user, { channel, purpose: 'claim_verification' });
    await audit(req, 'user.otp_request', 'user', req.user.id, { channel });
    res.json({
      message: `We sent a 6-digit code to ${result.sentTo}. It confirms you control that address, not ownership of any item.`,
      ...result
    });
  } catch (err) {
    next(err);
  }
});

router.post('/otp/verify', requireAuth, authLimiter, async (req, res, next) => {
  try {
    requireFields(req.body, ['code']);
    const result = await verifyOtp(req.user.id, req.body.code, 'claim_verification');
    if (!result.ok) return res.status(400).json({ error: result.error });
    await query('UPDATE claims SET otp_email_verified = 1 WHERE claimant_id = ? AND status IN (\'submitted\', \'needs_info\')', [
      req.user.id
    ]);
    await audit(req, 'user.otp_verify', 'user', req.user.id, { channel: result.channel });
    res.json({
      message: 'Code verified. This confirms you control the address, not ownership of the item.',
      channel: result.channel
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const fields = [];
    const values = [];
    let passwordChanged = false;
    if (req.body.fullName) {
      fields.push('full_name = ?');
      values.push(String(req.body.fullName).slice(0, 120));
    }
    if (req.body.phone !== undefined) {
      fields.push('phone = ?');
      values.push(req.body.phone || null);
    }
    if (req.body.locale) {
      fields.push('locale = ?');
      values.push(req.body.locale === 'hi' ? 'hi' : 'en');
    }
    if (req.body.privacyHideEmail !== undefined) {
      fields.push('privacy_hide_email = ?');
      values.push(req.body.privacyHideEmail ? 1 : 0);
    }
    if (req.body.privacyHidePhone !== undefined) {
      fields.push('privacy_hide_phone = ?');
      values.push(req.body.privacyHidePhone ? 1 : 0);
    }
    if (req.body.currentPassword && req.body.newPassword) {
      const rows = await query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
      const ok = await bcrypt.compare(req.body.currentPassword, rows[0].password_hash);
      if (!ok) return res.status(400).json({ error: 'Current password is incorrect.' });
      validatePassword(req.body.newPassword);
      fields.push('password_hash = ?');
      values.push(await bcrypt.hash(req.body.newPassword, config.bcryptRounds));
      // Rotating the password revokes every other session. The response carries
      // a fresh token so the device that made the change stays signed in.
      fields.push('token_version = token_version + 1');
      passwordChanged = true;
    }
    if (fields.length) {
      values.push(req.user.id);
      await query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    }
    if (req.body.preferences) {
      await query(
        `INSERT INTO notification_preferences (user_id, in_app, email_matches, email_claims, email_recovery)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           in_app = VALUES(in_app),
           email_matches = VALUES(email_matches),
           email_claims = VALUES(email_claims),
           email_recovery = VALUES(email_recovery)`,
        [
          req.user.id,
          req.body.preferences.inApp ? 1 : 0,
          req.body.preferences.emailMatches ? 1 : 0,
          req.body.preferences.emailClaims ? 1 : 0,
          req.body.preferences.emailRecovery ? 1 : 0
        ]
      );
    }
    await audit(req, 'user.update_profile', 'user', req.user.id);
    if (passwordChanged) await audit(req, 'user.password_change', 'user', req.user.id);
    const rows = await query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const body = { user: publicUser(rows[0]) };
    if (passwordChanged) body.token = signToken(rows[0]);
    res.json(body);
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const rows = await query('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL', [email]);
    if (rows[0]) {
      const token = randomToken();
      await query(
        'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 2 HOUR))',
        [rows[0].id, sha256(token)]
      );
      const link = `${config.appPublicUrl}/reset-password?token=${token}`;
      await sendMail({
        to: rows[0].email,
        subject: 'Reset your TrustFind password',
        text: `Reset link (valid 2 hours): ${link}`
      });
    }
    res.json({ message: 'If that email exists, a reset link was created. With SMTP disabled it is printed in the server log.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    requireFields(req.body, ['token', 'password']);
    validatePassword(req.body.password);
    const rows = await query(
      `SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()`,
      [sha256(req.body.token)]
    );
    if (!rows[0]) return res.status(400).json({ error: 'Reset link is invalid or expired.' });
    const hash = await bcrypt.hash(req.body.password, config.bcryptRounds);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, rows[0].user_id]);
    await query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [rows[0].id]);
    res.json({ message: 'Password updated. You can sign in now.' });
  } catch (err) {
    next(err);
  }
});

router.post('/verify-email', authLimiter, async (req, res, next) => {
  try {
    const token = req.body.token || req.query.token;
    if (!token) return res.status(400).json({ error: 'Missing token.' });
    const rows = await query(
      `SELECT * FROM email_verification_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()`,
      [sha256(token)]
    );
    if (!rows[0]) return res.status(400).json({ error: 'Verification link is invalid or expired.' });
    await query('UPDATE users SET email_verified = 1 WHERE id = ?', [rows[0].user_id]);
    await query('UPDATE email_verification_tokens SET used_at = NOW() WHERE id = ?', [rows[0].id]);
    res.json({ message: 'Email verified.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/me', requireAuth, async (req, res, next) => {
  try {
    requireFields(req.body, ['password']);
    const rows = await query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    const ok = await bcrypt.compare(req.body.password, rows[0].password_hash);
    if (!ok) return res.status(400).json({ error: 'Password is incorrect.' });
    await query(
      `UPDATE users SET deleted_at = NOW(), is_active = 0, email = CONCAT('deleted+', id, '@invalid.local'), phone = NULL
       WHERE id = ?`,
      [req.user.id]
    );
    await audit(req, 'user.delete_account', 'user', req.user.id);
    res.json({ message: 'Account scheduled for deletion. Personal contact details were removed.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
