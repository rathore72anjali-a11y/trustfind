const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

function num(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : Number(v);
}

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

// Placeholder secrets that must never be trusted. A token signed with one of
// these is forgeable by anyone who has read this file.
const WEAK_SECRETS = new Set([
  '',
  'dev-only-change-me',
  'change-this-to-a-long-random-string',
  'dev-trustfind-change-me-before-production',
  'secret',
  'changeme'
]);

function resolveJwtSecret() {
  const provided = process.env.JWT_SECRET || '';
  const weak = WEAK_SECRETS.has(provided) || provided.length < 32;
  if (weak) {
    if (isProd) {
      throw new Error(
        'JWT_SECRET must be set to a random string of at least 32 characters in production. ' +
          'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"'
      );
    }
    // Development fallback: use a per-process random secret instead of a
    // publicly known constant. Sessions end when the server restarts, which is
    // safe, whereas a fixed default would be forgeable.
    console.warn(
      '[config] JWT_SECRET is missing or too weak. Using a random secret for this process only; ' +
        'all sessions will be invalidated on restart. Set JWT_SECRET in backend/.env for stable sessions.'
    );
    return crypto.randomBytes(48).toString('base64url');
  }
  return provided;
}

const jwtSecret = resolveJwtSecret();

// Hosted deployments serve the app from a different origin than the API, and a
// comma-separated list lets localhost and the deployed frontend both work.
const frontendOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const config = {
  env,
  isProd,
  port: num('PORT', 5000),
  frontendUrl: frontendOrigins[0],
  frontendOrigins,
  jwtSecret,
  // Derived secret for signing short-lived file access tokens. Kept separate
  // from the JWT secret so the two cannot be used interchangeably.
  fileTokenSecret: crypto.createHmac('sha256', jwtSecret).update('trustfind-file-token-v1').digest(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: num('BCRYPT_ROUNDS', 10),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: num('DB_PORT', 3306),
    user: process.env.DB_USER || 'trustfind',
    password: process.env.DB_PASSWORD || 'trustfind',
    database: process.env.DB_NAME || 'trustfind',
    ssl: /^(1|true|yes)$/i.test(process.env.DB_SSL || '')
  },
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  localStorageDir: path.resolve(process.env.LOCAL_STORAGE_DIR || path.join(__dirname, '..', 'local-storage')),
  signedUrlTtl: num('SIGNED_URL_TTL_SECONDS', 300),
  ibm: {
    endpoint: process.env.IBM_COS_ENDPOINT || '',
    apiKeyId: process.env.IBM_COS_API_KEY_ID || '',
    instanceCrn: process.env.IBM_COS_INSTANCE_CRN || '',
    bucket: process.env.IBM_COS_BUCKET || '',
    region: process.env.IBM_COS_REGION || 'us-south',
    iamEndpoint: process.env.IBM_IAM_ENDPOINT || 'https://iam.cloud.ibm.com/identity/token'
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: num('SMTP_PORT', 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'TrustFind <noreply@localhost>'
  },
  appPublicUrl: process.env.APP_PUBLIC_URL || frontendOrigins[0],
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001',
  matchWeights: {
    image: num('MATCH_IMAGE_WEIGHT', 0.4),
    category: num('MATCH_CATEGORY_WEIGHT', 0.15),
    text: num('MATCH_TEXT_WEIGHT', 0.2),
    color: num('MATCH_COLOR_WEIGHT', 0.1),
    location: num('MATCH_LOCATION_WEIGHT', 0.1),
    date: num('MATCH_DATE_WEIGHT', 0.05)
  },
  rateLimitWindowMs: num('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  rateLimitMax: num('RATE_LIMIT_MAX', 200),
  // Credential endpoints get a much tighter budget to slow down brute-force and
  // reset-token enumeration. Counted per IP.
  authRateLimitWindowMs: num('AUTH_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  authRateLimitMax: num('AUTH_RATE_LIMIT_MAX', 20),
  otpTtlMinutes: num('OTP_TTL_MINUTES', 10),
  // Password guessing is capped per account as well as per IP: after
  // lockoutMaxAttempts wrong passwords the account refuses sign-in for
  // lockoutMinutes even from a fresh address.
  lockoutMaxAttempts: num('LOCKOUT_MAX_ATTEMPTS', 5),
  lockoutMinutes: num('LOCKOUT_MINUTES', 15),
  // How long a password-verified 2FA challenge may be exchanged for a session.
  twoFactorChallengeMinutes: num('TWO_FACTOR_CHALLENGE_MINUTES', 10),
  // New sign-ins from an address the account has not used before send an alert.
  loginAlerts: !/^(0|false|no)$/i.test(process.env.LOGIN_ALERTS || 'true')
};

config.ibmConfigured = Boolean(
  config.ibm.endpoint && config.ibm.apiKeyId && config.ibm.instanceCrn && config.ibm.bucket
);
config.smtpConfigured = Boolean(config.smtp.host);

module.exports = config;
