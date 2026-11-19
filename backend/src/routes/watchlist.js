const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { audit } = require('../services/audit');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const items = await query(
      `SELECT r.public_id, r.title, r.category, r.report_type, r.status, r.location_name,
              r.incident_date, r.created_at, w.created_at AS watched_at
       FROM watchlists w
       JOIN reports r ON r.id = w.report_id
       WHERE w.user_id = ?
       ORDER BY w.id DESC`,
      [req.user.id]
    );
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/:reportPublicId', async (req, res, next) => {
  try {
    const rows = await query('SELECT id FROM reports WHERE public_id = ?', [req.params.reportPublicId]);
    if (!rows[0]) return res.status(404).json({ error: 'Report not found.' });
    await query('INSERT IGNORE INTO watchlists (user_id, report_id) VALUES (?, ?)', [
      req.user.id,
      rows[0].id
    ]);
    await audit(req, 'watchlist.add', 'report', req.params.reportPublicId);
    res.status(201).json({ ok: true, watching: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:reportPublicId', async (req, res, next) => {
  try {
    await query(
      `DELETE w FROM watchlists w JOIN reports r ON r.id = w.report_id
       WHERE w.user_id = ? AND r.public_id = ?`,
      [req.user.id, req.params.reportPublicId]
    );
    await audit(req, 'watchlist.remove', 'report', req.params.reportPublicId);
    res.json({ ok: true, watching: false });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
