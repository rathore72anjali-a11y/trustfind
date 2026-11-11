const crypto = require('crypto');
const config = require('../config');
const { query } = require('../db');
const { sha256 } = require('../utils/ids');
const { sendMail } = require('./mailer');

const MAX_ATTEMPTS = 5;

/**
 * One-time codes.
 *
 * An OTP proves control of an inbox or phone number. It is deliberately NOT
 * treated as proof of ownership of an item — a moderator still reviews the
 * distinguishing-feature answers before anything is handed over.
 */

function generateCode() {
  // 6 digits, uniformly distributed.
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return 'your email';
  const head = local.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(local.length - 2, 1))}@${domain}`;
}

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return 'your phone';
  return `${'*'.repeat(Math.max(digits.length - 4, 0))}${digits.slice(-4)}`;
}

async function issueOtp(user, { channel = 'email', purpose = 'claim_verification' } = {}) {
  const destination = channel === 'phone' ? user.phone : user.email;
  if (!destination) {
    const err = new Error(
      channel === 'phone'
        ? 'Add a phone number to your profile before requesting a phone code.'
        : 'Your account has no email address on file.'
    );
    err.status = 400;
    throw err;
  }

  const code = generateCode();
  await query(
    `INSERT INTO otp_codes (user_id, channel, destination, code_hash, purpose, expires_at)
     VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
    [user.id, channel, String(destination).slice(0, 190), sha256(code), purpose, config.otpTtlMinutes]
  );

  // Only email delivery is implemented. A phone channel is recorded and logged
  // so the flow can be wired to an SMS provider later.
  const body =
    `Your TrustFind verification code is ${code}. ` +
    `It expires in ${config.otpTtlMinutes} minutes. ` +
    `This code confirms you control this ${channel === 'phone' ? 'number' : 'address'}; it is not proof of ownership of any item.`;
  await sendMail({
    to: channel === 'phone' ? user.email : destination,
    subject: 'TrustFind verification code',
    text: body
  });

  return {
    channel,
    purpose,
    sentTo: channel === 'phone' ? maskPhone(destination) : maskEmail(destination),
    expiresInMinutes: config.otpTtlMinutes,
    delivery: config.smtpConfigured ? 'email' : 'console',
    // With SMTP unconfigured the code is printed to the API console. Returning
    // it here is a development convenience only.
    devCode: config.smtpConfigured || config.isProd ? undefined : code
  };
}

async function verifyOtp(userId, code, purpose = 'claim_verification') {
  if (!/^\d{6}$/.test(String(code || ''))) {
    return { ok: false, error: 'Enter the 6-digit code.' };
  }
  const rows = await query(
    `SELECT * FROM otp_codes
     WHERE user_id = ? AND purpose = ? AND used_at IS NULL AND expires_at > NOW()
     ORDER BY id DESC LIMIT 1`,
    [userId, purpose]
  );
  const record = rows[0];
  if (!record) return { ok: false, error: 'That code has expired. Request a new one.' };
  if (record.attempts >= MAX_ATTEMPTS) {
    return { ok: false, error: 'Too many incorrect attempts. Request a new code.' };
  }

  const matches = crypto.timingSafeEqual(Buffer.from(record.code_hash), Buffer.from(sha256(String(code))));

  if (!matches) {
    await query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [record.id]);
    return { ok: false, error: 'That code is not correct.' };
  }

  await query('UPDATE otp_codes SET used_at = NOW() WHERE id = ?', [record.id]);
  return { ok: true, channel: record.channel, destination: record.destination };
}

/** True when the user verified a code for this purpose recently. */
async function hasRecentVerification(userId, purpose = 'claim_verification', withinMinutes = 60) {
  const rows = await query(
    `SELECT id FROM otp_codes
     WHERE user_id = ? AND purpose = ? AND used_at IS NOT NULL
       AND used_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)
     ORDER BY id DESC LIMIT 1`,
    [userId, purpose, withinMinutes]
  );
  return Boolean(rows[0]);
}

module.exports = { issueOtp, verifyOtp, hasRecentVerification, maskEmail, maskPhone };