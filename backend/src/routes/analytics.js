const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// Share of lost reports that reached a confirmed recovery.
function totalsRate(counts) {
  const lost = Number(counts.lost_count) || 0;
  const recovered = Number(counts.recovered_count) || 0;
  return lost ? Math.round((recovered / lost) * 1000) / 10 : null;
}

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
    const claimsByStatus = await query(
      'SELECT status, COUNT(*) AS count FROM claims GROUP BY status ORDER BY count DESC'
    );
    const topLocations = await query(
      `SELECT location_name, COUNT(*) AS count FROM reports
       ${whereOrg ? 'WHERE organization_id = ? AND' : 'WHERE'} location_name IS NOT NULL AND location_name <> ''
       GROUP BY location_name ORDER BY count DESC LIMIT 6`,
      params
    );
    const decisionTime = await query(
      `SELECT AVG(TIMESTAMPDIFF(HOUR, created_at, decision_at)) AS avg_hours
       FROM claims WHERE decision_at IS NOT NULL`
    );
    const personalRows = await query(
      `SELECT
         (SELECT COUNT(*) FROM reports WHERE reporter_id = ?) AS my_reports,
         (SELECT COUNT(*) FROM reports WHERE reporter_id = ? AND status = 'recovered') AS my_recovered,
         (SELECT COUNT(*) FROM reports WHERE reporter_id = ? AND status NOT IN ('recovered', 'closed')) AS my_open,
         (SELECT COUNT(*) FROM watchlists WHERE user_id = ?) AS my_watchlist,
         (SELECT COUNT(*) FROM saved_searches WHERE user_id = ?) AS my_saved_searches,
         (SELECT COUNT(*) FROM claims WHERE claimant_id = ?) AS my_claims`,
      [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id]
    );
    const myRecent = await query(
      `SELECT public_id, title, report_type, status, recovery_status, created_at
       FROM reports WHERE reporter_id = ? ORDER BY id DESC LIMIT 5`,
      [req.user.id]
    );

    const totals = {
      reports: Number(counts[0].total_reports) || 0,
      lost: Number(counts[0].lost_count) || 0,
      found: Number(counts[0].found_count) || 0,
      recovered: Number(counts[0].recovered_count) || 0,
      pending: Number(counts[0].pending_count) || 0,
      claims: Number(claims[0].c) || 0,
      matches: Number(matches[0].c) || 0,
      avgRecoveryHours: recoveryTime[0].avg_hours ? Number(recoveryTime[0].avg_hours) : null,
      recoveryRate: totalsRate(counts[0]),
      avgClaimDecisionHours: decisionTime[0].avg_hours ? Number(decisionTime[0].avg_hours) : null
    };

    res.json({
      totals,
      categories,
      trends,
      claimsByStatus,
      topLocations,
      personal: {
        reports: Number(personalRows[0].my_reports) || 0,
        recovered: Number(personalRows[0].my_recovered) || 0,
        open: Number(personalRows[0].my_open) || 0,
        watchlist: Number(personalRows[0].my_watchlist) || 0,
        savedSearches: Number(personalRows[0].my_saved_searches) || 0,
        claims: Number(personalRows[0].my_claims) || 0,
        recent: myRecent
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
