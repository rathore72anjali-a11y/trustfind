const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { audit } = require('../services/audit');
const { refreshMatchesFor } = require('../services/matching');
const storage = require('../services/storage');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const privileged = req.user.role === 'admin' || req.user.role === 'moderator';
    const rows = await query(
      `SELECT pm.*,
              lr.public_id AS lost_public_id, lr.title AS lost_title, lr.reporter_id AS lost_reporter,
              fr.public_id AS found_public_id, fr.title AS found_title, fr.reporter_id AS found_reporter
       FROM potential_matches pm
       JOIN reports lr ON lr.id = pm.lost_report_id
       JOIN reports fr ON fr.id = pm.found_report_id
       WHERE (? = 1 OR lr.reporter_id = ? OR fr.reporter_id = ?)
       ORDER BY pm.combined_score DESC`,
      [privileged ? 1 : 0, req.user.id, req.user.id]
    );
    // Both reports are involved in a match the viewer is allowed to see, so a
    // primary photo helps them judge the suggestion. Images stay private: every
    // URL is a short-lived signed URL, not a public object path.
    const reportIds = [...new Set(rows.flatMap((m) => [m.lost_report_id, m.found_report_id]))];
    const primaryKeys = {};
    if (reportIds.length) {
      const images = await query(
        `SELECT report_id, storage_key FROM item_images
         WHERE report_id IN (?) ORDER BY is_primary DESC, id ASC`,
        [reportIds]
      );
      for (const image of images) {
        if (!primaryKeys[image.report_id]) primaryKeys[image.report_id] = image.storage_key;
      }
    }
    const signedByKey = {};
    for (const key of new Set(Object.values(primaryKeys))) {
      signedByKey[key] = await storage.signedUrlFor(req, key);
    }
    const imageUrlFor = (reportId) => signedByKey[primaryKeys[reportId]] || null;
    res.json({
      matches: rows.map((m) => ({
        id: m.id,
        lostReportId: m.lost_public_id,
        foundReportId: m.found_public_id,
        lostTitle: m.lost_title,
        foundTitle: m.found_title,
        lostImageUrl: imageUrlFor(m.lost_report_id),
        foundImageUrl: imageUrlFor(m.found_report_id),
        scores: {
          image: Number(m.image_score),
          category: Number(m.category_score),
          text: Number(m.text_score),
          color: Number(m.color_score),
          location: Number(m.location_score),
          date: Number(m.date_score),
          combined: Number(m.combined_score)
        },
        explanation: m.explanation,
        status: m.status,
        disclaimer: 'Similarity is not proof of ownership. Claims still require distinguishing-feature review.'
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/decision', requireAuth, async (req, res, next) => {
  try {
    const decision = req.body.status;
    if (!['accepted', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'status must be accepted or rejected.' });
    }
    const rows = await query(
      `SELECT pm.*, lr.reporter_id AS lost_reporter, fr.reporter_id AS found_reporter
       FROM potential_matches pm
       JOIN reports lr ON lr.id = pm.lost_report_id
       JOIN reports fr ON fr.id = pm.found_report_id
       WHERE pm.id = ?`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Match not found.' });
    const m = rows[0];
    const allowed =
      req.user.role !== 'user' || req.user.id === m.lost_reporter || req.user.id === m.found_reporter;
    if (!allowed) return res.status(403).json({ error: 'Not allowed.' });
    await query('UPDATE potential_matches SET status = ?, decided_by = ?, decided_at = NOW() WHERE id = ?', [
      decision,
      req.user.id,
      m.id
    ]);
    await audit(req, 'match.decision', 'potential_match', m.id, { decision });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh/:publicId', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM reports WHERE public_id = ?', [req.params.publicId]);
    if (!rows[0]) return res.status(404).json({ error: 'Report not found.' });
    if (rows[0].reporter_id !== req.user.id && req.user.role === 'user') {
      return res.status(403).json({ error: 'Not allowed.' });
    }
    const created = await refreshMatchesFor(rows[0].id);
    res.json({
      evaluated: created.length,
      newMatches: created.filter((m) => m.isNew).length,
      updatedMatches: created.filter((m) => !m.isNew).length,
      matches: created
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
