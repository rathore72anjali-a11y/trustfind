const express = require('express');
const multer = require('multer');
const { query } = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const {
  sanitizeReportPayload,
  validateImageFile,
  approximateCoordinate,
  CATEGORIES,
  maskName
} = require('../utils/validation');
const { reportPublicId } = require('../utils/ids');
const storage = require('../services/storage');
const { audit } = require('../services/audit');
const { setReportStatus } = require('../services/status');
const { refreshMatchesFor } = require('../services/matching');
const { notify } = require('../services/notifications');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 6, fields: 25, parts: 40 }
});

const router = express.Router();

/**
 * People watching reports of the same category learn about a new opposite-type
 * listing. Capped so a popular category cannot fan out without bound.
 */
async function notifyWatchers(category, type, reporterId, publicId, title) {
  const watchers = await query(
    `SELECT DISTINCT w.user_id
     FROM watchlists w JOIN reports r ON r.id = w.report_id
     WHERE r.category = ? AND r.report_type <> ?
       AND r.status NOT IN ('recovered', 'closed')
       AND w.user_id <> ?
     LIMIT 50`,
    [category, type, reporterId]
  );
  await Promise.allSettled(
    watchers.map((w) =>
      notify(w.user_id, {
        title: 'A watched category has a new report',
        body: `“${title}” was just reported as ${type}. Open it to see whether it matches what you are watching.`,
        type: 'match',
        link: `/items/${publicId}`,
        email: true
      })
    )
  );
}

function canSeePrivate(req, report) {
  if (!req.user) return false;
  if (req.user.role === 'admin' || req.user.role === 'moderator') return true;
  return req.user.id === report.reporter_id;
}

async function attachImages(req, reports) {
  if (!reports.length) return reports;
  const ids = reports.map((r) => r.id);
  const images = await query(
    `SELECT id, report_id, storage_key, original_name, mime_type, is_primary FROM item_images WHERE report_id IN (?)`,
    [ids]
  );
  const byReport = {};
  for (const img of images) {
    img.url = await storage.signedUrlFor(req, img.storage_key);
    delete img.storage_key;
    (byReport[img.report_id] ||= []).push(img);
  }
  return reports.map((r) => ({ ...r, images: byReport[r.id] || [] }));
}

function serialize(req, report) {
  const privileged = Boolean(req.user && (req.user.role === 'admin' || req.user.role === 'moderator'));
  const isOwner = Boolean(req.user && req.user.id === report.reporter_id);
  const out = {
    id: report.public_id,
    numericId: report.id,
    type: report.report_type,
    isDemo: String(report.public_id).includes('-DEMO-'),
    title: report.title,
    category: report.category,
    description: report.description,
    color: report.color,
    distinguishingFeatures: report.distinguishing_features,
    incidentDate: report.incident_date,
    locationName: report.location_name,
    latitude: approximateCoordinate(report.latitude),
    longitude: approximateCoordinate(report.longitude),
    locationIsApproximate: Boolean(report.location_is_approximate),
    status: report.status,
    recoveryStatus: report.recovery_status,
    hasRecovery: Boolean(report.has_recovery),
    organizationId: report.organization_id,
    // Public listings never carry a full name: report owners are shown as
    // "Demo S." so browsing does not expose who reported what.
    reporterName: report.reporter_name ? maskName(report.reporter_name) : null,
    createdAt: report.created_at,
    updatedAt: report.updated_at,
    images: report.images || []
  };
  if (privileged || isOwner) {
    out.reporterNameFull = report.reporter_name || null;
  }
  if (canSeePrivate(req, report)) {
    out.privateVerificationNotes = report.private_verification_notes;
    out.reporterId = report.reporter_id;
  }
  return out;
}

router.get('/categories', (_req, res) => res.json({ categories: CATEGORIES }));

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const where = ['1=1'];
    const params = {};
    if (req.query.type) {
      where.push('r.report_type = :type');
      params.type = req.query.type;
    }
    if (req.query.category) {
      where.push('r.category = :category');
      params.category = req.query.category;
    }
    if (req.query.status) {
      where.push('r.status = :status');
      params.status = req.query.status;
    }
    if (req.query.q) {
      where.push('(r.title LIKE :q OR r.description LIKE :q OR r.location_name LIKE :q OR r.public_id LIKE :q)');
      params.q = `%${req.query.q}%`;
    }
    if (req.query.location) {
      where.push('r.location_name LIKE :location');
      params.location = `%${req.query.location}%`;
    }
    if (req.query.color) {
      where.push('r.color LIKE :color');
      params.color = `%${req.query.color}%`;
    }
    if (req.query.from) {
      where.push('r.incident_date >= :from');
      params.from = req.query.from;
    }
    if (req.query.to) {
      where.push('r.incident_date <= :to');
      params.to = req.query.to;
    }
    if (req.query.orgId) {
      where.push('r.organization_id = :orgId');
      params.orgId = Number(req.query.orgId);
    }
    if (req.query.mine === '1' && req.user) {
      where.push('r.reporter_id = :uid');
      params.uid = req.user.id;
    }
    const sortMap = {
      newest: 'r.created_at DESC',
      oldest: 'r.created_at ASC',
      date: 'r.incident_date DESC',
      status: 'r.status ASC'
    };
    const order = sortMap[req.query.sort] || sortMap.newest;
    const limit = Math.min(Number(req.query.limit) || 24, 100);
    const offset = Number(req.query.offset) || 0;
    const rows = await query(
      `SELECT r.*, u.full_name AS reporter_name
       FROM reports r JOIN users u ON u.id = r.reporter_id
       WHERE ${where.join(' AND ')}
       ORDER BY ${order}
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    const withImages = await attachImages(req, rows);
    res.json({ items: withImages.map((r) => serialize(req, r)) });
  } catch (err) {
    next(err);
  }
});

router.get('/map', optionalAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT public_id, report_type, title, category, status, latitude, longitude, location_name, incident_date
       FROM reports
       WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND status NOT IN ('closed')`
    );
    res.json({
      points: rows.map((r) => ({
        id: r.public_id,
        type: r.report_type,
        title: r.title,
        category: r.category,
        status: r.status,
        latitude: approximateCoordinate(r.latitude),
        longitude: approximateCoordinate(r.longitude),
        locationName: r.location_name,
        incidentDate: r.incident_date
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:publicId', optionalAuth, async (req, res, next) => {
  try {
    // The recovery record is readable only by its two parties and moderators,
    // so only those viewers are told that one exists.
    const viewerId = req.user?.id ?? 0;
    const canViewRecovery = Boolean(req.user && req.user.role !== 'user');
    const rows = await query(
      `SELECT r.*, u.full_name AS reporter_name,
              EXISTS(
                SELECT 1 FROM recovery_records rr
                WHERE rr.report_id = r.id
                  AND (? = 1 OR rr.lost_user_id = ? OR rr.found_user_id = ?)
              ) AS has_recovery
       FROM reports r JOIN users u ON u.id = r.reporter_id
       WHERE r.public_id = ?`,
      [canViewRecovery ? 1 : 0, viewerId, viewerId, req.params.publicId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Report not found.' });
    const [withImages] = await attachImages(req, rows);
    const history = await query(
      `SELECT from_status, to_status, note, created_at FROM status_history WHERE report_id = ? ORDER BY id`,
      [rows[0].id]
    );
    let isWatched = false;
    if (req.user) {
      const watch = await query('SELECT 1 FROM watchlists WHERE user_id = ? AND report_id = ?', [
        req.user.id,
        rows[0].id
      ]);
      isWatched = Boolean(watch[0]);
    }
    res.json({ item: { ...serialize(req, withImages), isWatched }, history });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, upload.array('photos', 6), async (req, res, next) => {
  try {
    const type = req.body.reportType || req.body.type;
    if (type !== 'lost' && type !== 'found') {
      return res.status(400).json({ error: 'reportType must be lost or found.' });
    }
    const payload = sanitizeReportPayload(req.body);
    const files = req.files || [];
    files.forEach(validateImageFile);
    const publicId = reportPublicId(type);
    const result = await query(
      `INSERT INTO reports
        (public_id, reporter_id, organization_id, report_type, title, category, description, color,
         distinguishing_features, private_verification_notes, incident_date, location_name, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        publicId,
        req.user.id,
        payload.organization_id,
        type,
        payload.title,
        payload.category,
        payload.description,
        payload.color,
        payload.distinguishing_features,
        payload.private_verification_notes,
        payload.incident_date,
        payload.location_name,
        payload.latitude,
        payload.longitude
      ]
    );
    const reportId = result.insertId;
    let primary = true;
    for (const file of files) {
      const key = storage.objectKey(`reports/${publicId}`, file.originalname, file.mimetype);
      await storage.putObject(key, file.buffer, file.mimetype);
      await query(
        `INSERT INTO item_images (report_id, storage_key, original_name, mime_type, byte_size, is_primary)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [reportId, key, file.originalname, file.mimetype, file.size, primary ? 1 : 0]
      );
      primary = false;
    }
    await setReportStatus(reportId, 'reported', req.user.id, 'Report created', { initial: true });
    await audit(req, 'report.create', 'report', publicId, {
      type,
      images: files.map((f) => ({
        bytes: f.size,
        mime: f.mimetype,
        width: f.width || null,
        height: f.height || null
      }))
    });
    refreshMatchesFor(reportId).catch((err) => console.warn('match refresh failed', err.message));
    notifyWatchers(payload.category, type, req.user.id, publicId, payload.title).catch((err) =>
      console.warn('watchlist notify failed', err.message)
    );
    res.status(201).json({ id: publicId, message: 'Report saved. Matching will run in the background.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/:publicId', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM reports WHERE public_id = ?', [req.params.publicId]);
    if (!rows[0]) return res.status(404).json({ error: 'Report not found.' });
    const report = rows[0];
    const privileged = req.user.role === 'admin' || req.user.role === 'moderator';
    if (report.reporter_id !== req.user.id && !privileged) {
      return res.status(403).json({ error: 'You can only edit your own reports.' });
    }
    const payload = sanitizeReportPayload({ ...report, ...{
      title: req.body.title ?? report.title,
      category: req.body.category ?? report.category,
      description: req.body.description ?? report.description,
      color: req.body.color ?? report.color,
      distinguishingFeatures: req.body.distinguishingFeatures ?? report.distinguishing_features,
      privateVerificationNotes: req.body.privateVerificationNotes ?? report.private_verification_notes,
      incidentDate: req.body.incidentDate ?? report.incident_date,
      locationName: req.body.locationName ?? report.location_name,
      latitude: req.body.latitude ?? report.latitude,
      longitude: req.body.longitude ?? report.longitude,
      organizationId: req.body.organizationId ?? report.organization_id
    }});
    await query(
      `UPDATE reports SET title=?, category=?, description=?, color=?, distinguishing_features=?,
        private_verification_notes=?, incident_date=?, location_name=?, latitude=?, longitude=?, organization_id=?
       WHERE id=?`,
      [
        payload.title,
        payload.category,
        payload.description,
        payload.color,
        payload.distinguishing_features,
        payload.private_verification_notes,
        payload.incident_date,
        payload.location_name,
        payload.latitude,
        payload.longitude,
        payload.organization_id,
        report.id
      ]
    );
    await audit(req, 'report.update', 'report', report.public_id);
    // Edits can change every matching signal, so recompute in the background.
    refreshMatchesFor(report.id).catch((err) => console.warn('match refresh failed', err.message));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:publicId/close', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM reports WHERE public_id = ?', [req.params.publicId]);
    if (!rows[0]) return res.status(404).json({ error: 'Report not found.' });
    if (rows[0].reporter_id !== req.user.id && req.user.role === 'user') {
      return res.status(403).json({ error: 'You can only close your own reports.' });
    }
    await query('UPDATE reports SET recovery_status = ?, closed_at = NOW() WHERE id = ?', [
      req.body.recovered ? 'recovered' : 'closed_unresolved',
      rows[0].id
    ]);
    await setReportStatus(rows[0].id, req.body.recovered ? 'recovered' : 'closed', req.user.id, req.body.note || 'Closed by reporter');
    await audit(req, 'report.close', 'report', rows[0].public_id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
