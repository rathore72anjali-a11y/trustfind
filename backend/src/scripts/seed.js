const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const config = require('../config');
const { demoItems, demoMatchPairs } = require('../data/demoItems');
const storage = require('../services/storage');
const { suggestMatchForPair } = require('../services/matching');

const uuid = () => crypto.randomUUID();

const ASSET_SOURCE_DIR = path.resolve(__dirname, '../../../frontend/public/assets/items');
const DEMO_KEY_PREFIX = 'demo/items';

function mysqlDate(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function upsertUser({ email, password, fullName, role, verified }) {
  const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  const hash = await bcrypt.hash(password, config.bcryptRounds);
  if (existing.length) {
    await pool.query(
      'UPDATE users SET password_hash = ?, full_name = ?, role = ?, email_verified = 1, is_active = 1, deleted_at = NULL WHERE id = ?',
      [hash, fullName, role, existing[0].id]
    );
    return existing[0].id;
  }
  const [result] = await pool.query(
    `INSERT INTO users (public_id, email, password_hash, full_name, role, email_verified)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [uuid(), email, hash, fullName, role, verified ? 1 : 0]
  );
  await pool.query('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [result.insertId]);
  return result.insertId;
}

// The matching service reads demo photos through the storage driver. Keep a
// local copy so AI image comparison works without exposing the frontend folder.
function syncDemoAssets() {
  const destDir = path.join(config.localStorageDir, DEMO_KEY_PREFIX);
  fs.mkdirSync(destDir, { recursive: true });
  const missing = [];
  for (const item of demoItems) {
    const source = path.join(ASSET_SOURCE_DIR, item.image);
    if (!fs.existsSync(source)) {
      missing.push(item.image);
      continue;
    }
    const dest = path.join(destDir, item.image);
    if (!fs.existsSync(dest) || fs.statSync(dest).size !== fs.statSync(source).size) {
      fs.copyFileSync(source, dest);
    }
  }
  if (missing.length) {
    throw new Error(`Demo photos are missing from ${ASSET_SOURCE_DIR}: ${missing.join(', ')}`);
  }
}

async function seedDemoItem(item, { userId, finderId, orgId }) {
  const reporterId = item.reporter === 'finder' ? finderId : userId;
  const sourcePath = path.join(ASSET_SOURCE_DIR, item.image);
  const byteSize = fs.statSync(sourcePath).size;
  const incidentDate = new Date(Date.now() - item.daysAgo * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  // Demo rows are the newest reports in the local catalogue, staggered a minute
  // apart so "newest first" ordering stays deterministic without pushing the
  // oldest demo record behind pre-existing local test reports. Odd/even minutes
  // alternate lost and found so Home and Browse never lead with a single type.
  const typeTotal = demoItems.filter((entry) => entry.type === item.type).length;
  const typeIndex = demoItems
    .filter((entry) => entry.type === item.type)
    .findIndex((entry) => entry.publicId === item.publicId);
  const minutesAgo = item.type === 'lost' ? (typeTotal - typeIndex) * 2 - 1 : (typeTotal - typeIndex) * 2;
  const createdAt = new Date(Date.now() - minutesAgo * 60 * 1000);
  const status = item.status || 'reported';
  const recoveryStatus =
    item.recoveryStatus ||
    (status === 'recovered' ? 'recovered' : status === 'under_review' ? 'in_progress' : 'open');
  const closedAt = status === 'recovered' ? mysqlDate(createdAt) : null;

  await pool.query(
    `INSERT INTO reports
      (public_id, reporter_id, organization_id, report_type, title, category, description, color,
       distinguishing_features, private_verification_notes, incident_date, location_name, latitude,
       longitude, status, recovery_status, closed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       reporter_id = VALUES(reporter_id),
       organization_id = VALUES(organization_id),
       report_type = VALUES(report_type),
       title = VALUES(title),
       category = VALUES(category),
       description = VALUES(description),
       color = VALUES(color),
       distinguishing_features = VALUES(distinguishing_features),
       private_verification_notes = VALUES(private_verification_notes),
       incident_date = VALUES(incident_date),
       location_name = VALUES(location_name),
       latitude = VALUES(latitude),
       longitude = VALUES(longitude),
       created_at = VALUES(created_at),
       updated_at = VALUES(updated_at)`,
    [
      item.publicId,
      reporterId,
      orgId,
      item.type,
      item.title,
      item.category,
      item.description,
      item.color,
      item.features,
      item.privateNotes || null,
      incidentDate,
      item.location.name,
      item.location.lat,
      item.location.lng,
      status,
      recoveryStatus,
      closedAt,
      createdAt,
      createdAt
    ]
  );

  const [rows] = await pool.query('SELECT id, status FROM reports WHERE public_id = ?', [item.publicId]);
  const report = rows[0];

  const [images] = await pool.query(
    'SELECT storage_key, is_primary FROM item_images WHERE report_id = ?',
    [report.id]
  );
  const hasRealPhoto = images.some((image) => !String(image.storage_key).startsWith(`${DEMO_KEY_PREFIX}/`));
  // Only demo image rows are replaced. A real upload always keeps priority.
  await pool.query(
    "DELETE FROM item_images WHERE report_id = ? AND storage_key LIKE 'demo/items/%'",
    [report.id]
  );
  await pool.query(
    `INSERT INTO item_images (report_id, storage_key, original_name, mime_type, byte_size, is_primary)
     VALUES (?, ?, ?, 'image/webp', ?, ?)`,
    [
      report.id,
      `${DEMO_KEY_PREFIX}/${item.image}`,
      item.image,
      byteSize,
      hasRealPhoto ? 0 : 1
    ]
  );

  const [history] = await pool.query(
    'SELECT id FROM status_history WHERE report_id = ? LIMIT 1',
    [report.id]
  );
  if (!history.length) {
    await pool.query(
      `INSERT INTO status_history (report_id, from_status, to_status, actor_id, note, created_at)
       VALUES (?, NULL, ?, ?, ?, ?)`,
      [
        report.id,
        'reported',
        reporterId,
        'Demo catalogue record created for preview.',
        mysqlDate(createdAt)
      ]
    );
    if (report.status === 'recovered') {
      await pool.query(
        `INSERT INTO status_history (report_id, from_status, to_status, actor_id, note, created_at)
         VALUES (?, 'reported', 'recovered', ?, ?, ?)`,
        [report.id, reporterId, 'Demo handover confirmed by both parties.', mysqlDate(new Date())]
      );
    } else if (report.status === 'under_review') {
      await pool.query(
        `INSERT INTO status_history (report_id, from_status, to_status, actor_id, note, created_at)
         VALUES (?, 'reported', 'under_review', ?, ?, ?)`,
        [report.id, null, 'Demo evidence placed under moderator review.', mysqlDate(new Date())]
      );
    }
  }

  return report.id;
}

async function run() {
  const adminId = await upsertUser({
    email: 'admin@trustfind.local',
    password: 'Admin@123',
    fullName: 'TrustFind Admin',
    role: 'admin',
    verified: true
  });
  const modId = await upsertUser({
    email: 'moderator@trustfind.local',
    password: 'Mod@123',
    fullName: 'Campus Moderator',
    role: 'moderator',
    verified: true
  });
  const userId = await upsertUser({
    email: 'user@trustfind.local',
    password: 'User@123',
    fullName: 'Demo Student',
    role: 'user',
    verified: true
  });
  const finderId = await upsertUser({
    email: 'finder@trustfind.local',
    password: 'Finder@123',
    fullName: 'Demo Finder',
    role: 'user',
    verified: true
  });

  const [orgs] = await pool.query('SELECT id FROM organizations ORDER BY id LIMIT 1');
  const orgId = orgs[0]?.id || null;
  if (orgId) {
    for (const uid of [adminId, modId, userId, finderId]) {
      await pool.query(
        `INSERT INTO org_memberships (organization_id, user_id, org_role, status)
         VALUES (?, ?, ?, 'active')
         ON DUPLICATE KEY UPDATE status = 'active'`,
        [orgId, uid, uid === adminId ? 'org_admin' : 'member']
      );
    }
  }

  syncDemoAssets();

  const reportIds = new Map();
  for (const item of demoItems) {
    const id = await seedDemoItem(item, { userId, finderId, orgId });
    reportIds.set(item.publicId, id);
  }
  console.log(`Demo catalogue ready: ${demoItems.length} records with local photos.`);

  // Demo reports are synthetic, so any match involving two of them is ours to
  // curate. Drop earlier cross-product suggestions and keep only the intended
  // pairs below; matches between demo and real reports are left untouched.
  const curatedPairs = new Set(demoMatchPairs.map((pair) => `${pair.lost}|${pair.found}`));
  const [existingDemoMatches] = await pool.query(
    `SELECT pm.id, lr.public_id AS lost_public_id, fr.public_id AS found_public_id
     FROM potential_matches pm
     JOIN reports lr ON lr.id = pm.lost_report_id
     JOIN reports fr ON fr.id = pm.found_report_id
     WHERE lr.public_id LIKE '%DEMO%' AND fr.public_id LIKE '%DEMO%'`
  );
  const staleIds = existingDemoMatches
    .filter((match) => !curatedPairs.has(`${match.lost_public_id}|${match.found_public_id}`))
    .map((match) => match.id);
  if (staleIds.length) {
    await pool.query('DELETE FROM potential_matches WHERE id IN (?)', [staleIds]);
  }
  await pool.query(
    `DELETE n FROM notifications n
     JOIN users u ON u.id = n.user_id
     WHERE u.email IN (?, ?) AND n.type = 'match' AND n.link LIKE '%DEMO-%'`,
    ['user@trustfind.local', 'finder@trustfind.local']
  );

  // Score the curated pairs through the real matching pipeline so the matches
  // page shows genuine AI output rather than hand-written scores.
  for (const pair of demoMatchPairs) {
    const lostId = reportIds.get(pair.lost);
    const foundId = reportIds.get(pair.found);
    if (!lostId || !foundId) continue;
    try {
      const saved = await suggestMatchForPair(lostId, foundId);
      console.log(
        saved
          ? `  Match ${pair.lost} -> ${pair.found}: ${saved.score.toFixed(4)} (${saved.isNew ? 'new' : 'updated'}).`
          : `  Match ${pair.lost} -> ${pair.found}: below the suggestion threshold.`
      );
    } catch (err) {
      console.warn(`  Matching ${pair.lost} -> ${pair.found} skipped: ${err.message}`);
    }
  }

  // Dropping a stale demo match does not roll back the status it applied, since
  // that flag may also reflect a match with a real report. Only demo reports that
  // now have no match at all go back to 'reported'.
  await pool.query(
    `UPDATE reports r
     SET r.status = 'reported'
     WHERE r.public_id LIKE '%DEMO-%'
       AND r.status = 'potential_match'
       AND NOT EXISTS (
         SELECT 1 FROM potential_matches pm
         WHERE pm.lost_report_id = r.id OR pm.found_report_id = r.id
       )`
  );

  const [[demoCount]] = await pool.query(
    "SELECT COUNT(*) AS total FROM reports WHERE public_id LIKE '%DEMO%'"
  );
  const [[imageCount]] = await pool.query(
    "SELECT COUNT(*) AS total FROM item_images WHERE storage_key LIKE 'demo/items/%'"
  );
  console.log(`Demo reports in database: ${demoCount.total}; demo photos linked: ${imageCount.total}.`);
  console.log('Demo accounts:');
  console.log('  admin@trustfind.local / Admin@123');
  console.log('  moderator@trustfind.local / Mod@123');
  console.log('  user@trustfind.local / User@123');
  console.log('  finder@trustfind.local / Finder@123');
  await pool.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
