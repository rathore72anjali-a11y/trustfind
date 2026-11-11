const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const privileged = req.user.role === 'admin' || req.user.role === 'moderator';
    const orgFilter = req.query.orgId && privileged ? Number(req.query.orgId) : null;

    const whereOrg = orgFilter ? 'WHERE organization_id = ?' : '';
    const params = orgFilter ? [orgFilter] : [];

    const counts = await query(
      `SELECT
         COUNT(*) AS total_reports,
         SUM(report_type = 'lost') AS lost_count,
         SUM(report_type = 'found') AS found_count,
         SUM(status = 'recovered') AS recovered_count,
         SUM(status NOT IN ('recovered', 'closed')) AS pending_count
       FROM reports ${whereOrg}`,
      params
    );
    const claims = await query('SELECT COUNT(*) AS c FROM claims');
    const matches = await query('SELECT COUNT(*) AS c FROM potential_matches');
    const categories = await query(
      `SELECT category, COUNT(*) AS count FROM reports ${whereOrg} GROUP BY category ORDER BY count DESC`,
      params
    );
    const trends = await query(
      // Format in SQL so the value serialises as "2026-10-23" instead of a full
      // ISO timestamp on the chart axis.
      `SELECT DATE_FORMAT(DATE(created_at), '%Y-%m-%d') AS day, COUNT(*) AS count
       FROM reports
       ${whereOrg ? whereOrg + ' AND' : 'WHERE'} created_at > DATE_SUB(NOW(), INTERVAL 30 DAY)
       GROUP BY day
       ORDER BY day`,
      params
    );
    const recoveryTime = await query(
      `SELECT AVG(TIMESTAMPDIFF(HOUR, r.created_at, rec.confirmed_at)) AS avg_hours
       FROM recovery_records rec
       JOIN reports r ON r.id = rec.report_id
       WHERE rec.confirmed_at IS NOT NULL`
    );
    res.json({
      totals: {
        reports: Number(counts[0].total_reports) || 0,
        lost: Number(counts[0].lost_count) || 0,
        found: Number(counts[0].found_count) || 0,
        recovered: Number(counts[0].recovered_count) || 0,
        pending: Number(counts[0].pending_count) || 0,
        claims: Number(claims[0].c) || 0,
        matches: Number(matches[0].c) || 0,
        avgRecoveryHours: recoveryTime[0].avg_hours ? Number(recoveryTime[0].avg_hours) : null
      },
      categories,
      trends
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
