const crypto = require('crypto');

function uuid() {
  return crypto.randomUUID();
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function reportPublicId(type) {
  const prefix = type === 'lost' ? 'TFL' : 'TFF';
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${date}-${rand}`;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => v === null || v === undefined)) return null;
  const toRad = (d) => (Number(d) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function jaccard(a, b) {
  const sa = new Set(tokenize(a));
  const sb = new Set(tokenize(b));
  if (!sa.size && !sb.size) return 0;
  let inter = 0;
  for (const x of sa) if (sb.has(x)) inter += 1;
  return inter / new Set([...sa, ...sb]).size;
}

function colorScore(a, b) {
  const na = String(a || '').toLowerCase().trim();
  const nb = String(b || '').toLowerCase().trim();
  if (!na || !nb) return 0.3;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.75;
  return 0.1;
}

function dateScore(d1, d2) {
  const a = new Date(d1);
  const b = new Date(d2);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0.2;
  const days = Math.abs(a - b) / (1000 * 60 * 60 * 24);
  if (days <= 1) return 1;
  if (days <= 7) return 0.8;
  if (days <= 30) return 0.5;
  if (days <= 90) return 0.25;
  return 0.05;
}

function locationScore(r1, r2) {
  const km = haversineKm(r1.latitude, r1.longitude, r2.latitude, r2.longitude);
  if (km === null) {
    const n1 = String(r1.location_name || '').toLowerCase();
    const n2 = String(r2.location_name || '').toLowerCase();
    if (!n1 || !n2) return 0.2;
    return n1 === n2 ? 0.85 : jaccard(n1, n2);
  }
  if (km <= 0.3) return 1;
  if (km <= 1) return 0.85;
  if (km <= 5) return 0.6;
  if (km <= 20) return 0.3;
  return 0.05;
}

module.exports = {
  uuid,
  sha256,
  randomToken,
  reportPublicId,
  haversineKm,
  tokenize,
  jaccard,
  colorScore,
  dateScore,
  locationScore
};
