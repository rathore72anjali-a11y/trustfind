const express = require('express');
const { query } = require('../db');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { setReportStatus } = require('../services/status');
const { notify } = require('../services/notifications');
const { audit } = require('../services/audit');

const router = express.Router();

router.get('/:reportPublicId', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT rr.*, r.public_id AS report_public_id, r.reporter_id
       FROM recovery_records rr
       JOIN reports r ON r.id = rr.report_id
       WHERE r.public_id = ?`,
      [req.params.reportPublicId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'No recovery record yet.' });
    const rec = rows[0];
    const allowed =
      req.user.role !== 'user' ||
      req.user.id === rec.lost_user_id ||
      req.user.id === rec.found_user_id;
    if (!allowed) return res.status(403).json({ error: 'Not allowed.' });
    res.json({
      recovery: {
        id: rec.public_id,
        reportId: rec.report_public_id,
        lostConfirmed: Boolean(rec.lost_confirmed),
        foundConfirmed: Boolean(rec.found_confirmed),
        confirmedAt: rec.confirmed_at,
        notes: rec.handover_notes
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:reportPublicId/confirm', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT rr.*, r.id AS rid, r.public_id AS report_public_id
       FROM recovery_records rr JOIN reports r ON r.id = rr.report_id
       WHERE r.public_id = ?`,
      [req.params.reportPublicId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'No recovery record yet.' });
    const rec = rows[0];
    let lost = rec.lost_confirmed;
    let found = rec.found_confirmed;
    if (req.user.id === rec.lost_user_id) lost = 1;
    else if (req.user.id === rec.found_user_id) found = 1;
    else if (req.user.role === 'moderator' || req.user.role === 'admin') {
      lost = 1;
      found = 1;
    } else {
      return res.status(403).json({ error: 'Only the two parties or a moderator can confirm handover.' });
    }
    await query('UPDATE recovery_records SET lost_confirmed = ?, found_confirmed = ?, handover_notes = ? WHERE id = ?', [
      lost,
      found,
      req.body.notes || rec.handover_notes,
      rec.id
    ]);
    if (lost && found) {
      await query('UPDATE recovery_records SET confirmed_at = NOW() WHERE id = ?', [rec.id]);
      await query('UPDATE reports SET recovery_status = ? WHERE id = ?', ['recovered', rec.rid]);
      await setReportStatus(rec.rid, 'recovered', req.user.id, 'Both parties confirmed handover');
      await notify(rec.lost_user_id, {
        title: 'Item recovered',
        body: `Handover for ${rec.report_public_id} is confirmed.`,
        type: 'recovery',
        link: `/items/${rec.report_public_id}`,
        email: true
      });
      await notify(rec.found_user_id, {
        title: 'Handover confirmed',
        body: `Recovery record created for ${rec.report_public_id}.`,
        type: 'recovery',
        link: `/items/${rec.report_public_id}`,
        email: true
      });
    }
    await audit(req, 'recovery.confirm', 'recovery', rec.public_id);
    res.json({ ok: true, recovered: Boolean(lost && found) });
  } catch (err) {
    next(err);
  }
});

router.post('/:reportPublicId/dispute', requireAuth, requireRoles('moderator', 'admin', 'user'), async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT rr.*, r.id AS rid FROM recovery_records rr JOIN reports r ON r.id = rr.report_id WHERE r.public_id = ?`,
      [req.params.reportPublicId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'No recovery record yet.' });
    const rec = rows[0];
    // Only the two parties involved or a moderator may open a dispute. Without
    // this check any signed-in user could push an arbitrary report into
    // "under review".
    const isParty = req.user.id === rec.lost_user_id || req.user.id === rec.found_user_id;
    const isModerator = req.user.role === 'moderator' || req.user.role === 'admin';
    if (!isParty && !isModerator) {
      return res.status(403).json({ error: 'Only the people involved or a moderator can open a dispute.' });
    }
    // A dispute legitimately reopens a report that was already at
    // "return arranged", so this transition is allowed past the terminal guard.
    await setReportStatus(rec.rid, 'under_review', req.user.id, req.body.reason || 'Dispute opened', {
      force: isModerator
    });
    await audit(req, 'recovery.dispute', 'recovery', rec.public_id, { reason: req.body.reason });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
