const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

function ensureLocalDir() {
  fs.mkdirSync(config.localStorageDir, { recursive: true });
}

function getCosClient() {
  if (!config.ibmConfigured) return null;
  // ibm-cos-sdk is loaded only when credentials exist.
  const IBM = require('ibm-cos-sdk');
  return new IBM.S3({
    endpoint: config.ibm.endpoint,
    apiKeyId: config.ibm.apiKeyId,
    serviceInstanceId: config.ibm.instanceCrn,
    ibmAuthEndpoint: config.ibm.iamEndpoint,
    signatureVersion: 'iam'
  });
}

function usingIbmCos() {
  return Boolean(config.ibmConfigured && config.storageDriver === 'ibm');
}

async function putObject(key, buffer, mimeType) {
  if (usingIbmCos()) {
    const cos = getCosClient();
    await cos
      .putObject({
        Bucket: config.ibm.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType
      })
      .promise();
    return { driver: 'ibm', key };
  }
  ensureLocalDir();
  const dest = path.join(config.localStorageDir, key);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buffer);
  return { driver: 'local', key };
}

function assertSafeKey(key) {
  // storage_key values are generated internally, but a signed token could in
  // principle carry anything, so refuse path traversal before touching disk.
  const normalised = path.posix.normalize(String(key));
  if (normalised.startsWith('..') || path.isAbsolute(normalised) || normalised.includes('..')) {
    const err = new Error('Invalid storage key.');
    err.status = 400;
    throw err;
  }
  return normalised;
}

async function getObjectBuffer(key) {
  const safeKey = assertSafeKey(key);
  if (usingIbmCos()) {
    const cos = getCosClient();
    const obj = await cos.getObject({ Bucket: config.ibm.bucket, Key: safeKey }).promise();
    // The SDK returns a stream (or Buffer). Normalise to a Buffer so callers and
    // res.send() behave the same as the local driver.
    if (Buffer.isBuffer(obj.Body)) return obj.Body;
    const chunks = [];
    for await (const chunk of obj.Body) chunks.push(chunk);
    return Buffer.concat(chunks);
  }
  const dest = path.join(config.localStorageDir, safeKey);
  return fs.readFileSync(dest);
}

/* ------------------------------------------------------------------ *
 * Signed file access tokens
 *
 * Tokens are stateless HMACs of (key, expiry) rather than random values held
 * in memory. The previous implementation minted a fresh random token on every
 * serialisation into a Map that was never pruned: that leaked memory and broke
 * every image URL whenever the API restarted.
 * ------------------------------------------------------------------ */

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function signPayload(payload) {
  return crypto.createHmac('sha256', config.fileTokenSecret).update(payload).digest('base64url');
}

function createSignedToken(key, ttlSeconds = config.signedUrlTtl) {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${b64url(key)}.${expires}`;
  return `${payload}.${signPayload(payload)}`;
}

function resolveSignedToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [encodedKey, expires, signature] = parts;
  const payload = `${encodedKey}.${expires}`;
  const expected = signPayload(payload);

  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return null;

  const expiresAt = Number(expires);
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) return null;

  try {
    return Buffer.from(encodedKey, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

function publicFileUrl(req, key) {
  const token = createSignedToken(key);
  const base = `${req.protocol}://${req.get('host')}`;
  return `${base}/api/files/${token}`;
}

async function ibmSignedUrl(key) {
  const cos = getCosClient();
  return cos.getSignedUrlPromise('getObject', {
    Bucket: config.ibm.bucket,
    Key: key,
    Expires: config.signedUrlTtl
  });
}

// Demo catalogue photos are original assets shipped with the frontend. They are
// intentionally public and must not expire like uploaded evidence, so the API
// exposes their stable local path instead of minting a signed URL.
const DEMO_ASSET_PREFIX = 'demo/items/';

function isDemoAsset(key) {
  return String(key || '').startsWith(DEMO_ASSET_PREFIX);
}

async function signedUrlFor(req, key) {
  if (isDemoAsset(key)) {
    return `/assets/items/${path.posix.basename(String(key))}`;
  }
  if (usingIbmCos()) {
    try {
      return await ibmSignedUrl(key);
    } catch (err) {
      console.warn('IBM signed URL failed, using local token URL:', err.message);
    }
  }
  return publicFileUrl(req, key);
}

const MIME_EXTENSION = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

function objectKey(folder, originalName, mimeType) {
  const safe = String(originalName || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
  const ext = MIME_EXTENSION[mimeType];
  if (ext) {
    // The stored extension follows the sniffed content type, not the name the
    // uploader chose, so the file route can serve it with a matching MIME type.
    const base = safe.replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-70) || 'image';
    return `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${base}.${ext}`;
  }
  return `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safe}`;
}

module.exports = {
  putObject,
  getObjectBuffer,
  signedUrlFor,
  resolveSignedToken,
  objectKey,
  isDemoAsset,
  usingIbmCos,
  storageMode: usingIbmCos() ? 'ibm' : 'local'
};