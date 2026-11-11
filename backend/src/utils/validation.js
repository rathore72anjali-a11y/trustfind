const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const CATEGORIES = [
  'electronics',
  'wallet',
  'id-card',
  'keys',
  'bag',
  'clothing',
  'jewelry',
  'documents',
  'stationery',
  'accessories',
  'pet',
  'other'
];

// Questions a claimant is asked about an item's distinguishing features. The
// owner answers the same set privately when filing the report, which is what a
// moderator compares against. They are never shown on the public item page.
const VERIFICATION_QUESTIONS = [
  'What exact colour or colour combination is the item?',
  'What brand, model, or size markings are on it?',
  'Describe any damage, engraving, sticker, or unique mark.',
  'What was inside or attached to it when you last had it?',
  'Where and when exactly did you lose it?'
];

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) {
    const err = new Error(`Missing required fields: ${missing.join(', ')}`);
    err.status = 400;
    throw err;
  }
}

function validatePassword(password) {
  if (!password || password.length < 8) {
    const err = new Error('Password must be at least 8 characters.');
    err.status = 400;
    throw err;
  }
}

/**
 * Determine an image type from the leading bytes of a buffer.
 *
 * The browser-supplied `file.mimetype` is attacker-controlled: anything can be
 * uploaded while claiming to be image/png. Sniffing the actual content means a
 * file that is later served with an image content-type really is an image.
 */
function sniffImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  const head = buffer.subarray(0, 6).toString('ascii');
  if (head === 'GIF87a' || head === 'GIF89a') return 'image/gif';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

function validateImageFile(file) {
  if (!file) return;
  if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
    const err = new Error('Only JPEG, PNG, WebP, and GIF images are allowed.');
    err.status = 400;
    throw err;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    const err = new Error('Each image must be 8 MB or smaller.');
    err.status = 400;
    throw err;
  }
  if (file.buffer) {
    const actual = sniffImageType(file.buffer);
    if (!actual) {
      const err = new Error('That file does not look like a valid image.');
      err.status = 400;
      throw err;
    }
    // Trust the sniffed type from here on, not the client's claim.
    file.mimetype = actual;
  }
}

/**
 * Reduce a display name to something that identifies a person without
 * publishing it in full: "Demo Student" -> "Demo S.".
 */
function maskName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'TrustFind member';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/**
 * Accept either a free-text answer or an array of { question, answer } pairs and
 * normalise to a JSON string for storage in claims.distinguishing_answers.
 */
function normaliseAnswers(body) {
  // Multipart form submissions deliver `answers` as a JSON string rather than a
  // parsed array, so normalise both shapes before validating.
  let answers = body.answers;
  if (typeof answers === 'string') {
    try {
      answers = JSON.parse(answers);
    } catch {
      answers = null;
    }
  }
  if (Array.isArray(answers) && answers.length) {
    const cleaned = answers
      .filter((a) => a && String(a.answer || '').trim())
      .slice(0, 20)
      .map((a) => ({
        question: String(a.question || '').slice(0, 300),
        answer: String(a.answer).slice(0, 600)
      }));
    if (cleaned.length) return JSON.stringify(cleaned);
  }
  if (body.distinguishingAnswers && String(body.distinguishingAnswers).trim()) {
    return JSON.stringify([
      { question: 'Describe the distinguishing features you believe only the owner would know.', answer: String(body.distinguishingAnswers).slice(0, 4000) }
    ]);
  }
  return null;
}

/** Read back what normaliseAnswers stored, tolerating legacy plain text. */
function parseAnswers(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // legacy free-text value
  }
  return [{ question: 'Distinguishing features', answer: String(raw) }];
}

// Public views show an area, not a doorstep. Three decimal places is roughly
// 110 m at the equator: enough for map discovery, too coarse for a street address.
function approximateCoordinate(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Number(n.toFixed(3)) : null;
}

function sanitizeReportPayload(body) {
  requireFields(body, ['title', 'category', 'description', 'incidentDate', 'locationName']);
  const category = String(body.category).toLowerCase();
  if (!CATEGORIES.includes(category)) {
    const err = new Error(`Invalid category. Use one of: ${CATEGORIES.join(', ')}`);
    err.status = 400;
    throw err;
  }
  const lat = body.latitude === '' || body.latitude === undefined ? null : Number(body.latitude);
  const lng = body.longitude === '' || body.longitude === undefined ? null : Number(body.longitude);
  if ((lat !== null && Number.isNaN(lat)) || (lng !== null && Number.isNaN(lng))) {
    const err = new Error('Latitude and longitude must be numbers.');
    err.status = 400;
    throw err;
  }
  if (lat !== null && (lat < -90 || lat > 90)) {
    const err = new Error('Latitude must be between -90 and 90.');
    err.status = 400;
    throw err;
  }
  if (lng !== null && (lng < -180 || lng > 180)) {
    const err = new Error('Longitude must be between -180 and 180.');
    err.status = 400;
    throw err;
  }
  const date = String(body.incidentDate).slice(0, 10);
  if (Number.isNaN(new Date(date).getTime())) {
    const err = new Error('incidentDate must be a valid date (YYYY-MM-DD).');
    err.status = 400;
    throw err;
  }
  return {
    title: String(body.title).slice(0, 160),
    category,
    description: String(body.description).slice(0, 4000),
    color: body.color ? String(body.color).slice(0, 48) : null,
    distinguishing_features: body.distinguishingFeatures ? String(body.distinguishingFeatures).slice(0, 2000) : null,
    private_verification_notes: body.privateVerificationNotes
      ? String(body.privateVerificationNotes).slice(0, 2000)
      : null,
    incident_date: date,
    location_name: String(body.locationName).slice(0, 160),
    latitude: approximateCoordinate(lat),
    longitude: approximateCoordinate(lng),
    organization_id: body.organizationId ? Number(body.organizationId) : null
  };
}

module.exports = {
  CATEGORIES,
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  VERIFICATION_QUESTIONS,
  isEmail,
  requireFields,
  validatePassword,
  sniffImageType,
  validateImageFile,
  maskName,
  normaliseAnswers,
  parseAnswers,
  approximateCoordinate,
  sanitizeReportPayload
};