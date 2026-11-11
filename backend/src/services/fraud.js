const { query } = require('../db');
const { notify } = require('./notifications');

async function alertModerators(details, claimId) {
  const moderators = await query(
    "SELECT id FROM users WHERE role IN ('moderator', 'admin') AND is_active = 1 AND deleted_at IS NULL"
  );
  for (const mod of moderators) {
    await notify(mod.id, {
      title: 'Fraud review flag',
      body: `${details} Claim #${claimId} is waiting in the admin dashboard; this flag is for human review and is not an accusation.`,
      type: 'admin',
      link: '/admin'
    });
  }
}

async function raiseFlag({ userId, claimId, flagType, severity, details }) {
  await query(
    `INSERT INTO fraud_flags (user_id, claim_id, flag_type, severity, details)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, claimId, flagType, severity, details]
  );
  await alertModerators(details, claimId);
}

async function evaluateClaimFraud(claimantId, claimId, reportId) {
  const recent = await query(
    `SELECT COUNT(*) AS c FROM claims
     WHERE claimant_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
    [claimantId]
  );
  if (recent[0].c >= 4) {
    await raiseFlag({
      userId: claimantId,
      claimId,
      flagType: 'rapid_claims',
      severity: 'high',
      details: 'Multiple claims submitted within 24 hours. Flagged for human review only — this is not an accusation.'
    });
  }

  const rejected = await query(
    `SELECT COUNT(*) AS c FROM claims WHERE claimant_id = ? AND status = 'rejected'`,
    [claimantId]
  );
  if (rejected[0].c >= 3) {
    await raiseFlag({
      userId: claimantId,
      claimId,
      flagType: 'repeated_rejections',
      severity: 'medium',
      details: 'This account has several previously rejected claims. A moderator should review supporting evidence carefully.'
    });
  }

  const sameItem = await query(
    `SELECT COUNT(*) AS c FROM claims WHERE report_id = ? AND status IN ('submitted', 'needs_info', 'approved')`,
    [reportId]
  );
  if (sameItem[0].c >= 3) {
    await raiseFlag({
      userId: claimantId,
      claimId,
      flagType: 'contested_item',
      severity: 'medium',
      details: 'Several people have claimed the same item. Treat as a dispute until a moderator decides.'
    });
  }
}

module.exports = { evaluateClaimFraud };
