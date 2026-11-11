const { query } = require('../db');

// The documented recovery workflow.
const ORDER = [
  'reported',
  'potential_match',
  'claim_submitted',
  'under_review',
  'return_arranged',
  'recovered',
  'closed'
];

// Once a report reaches one of these it is resolved. Automatic background work
// must never pull it back, and a new claim on a resolved item is refused.
const TERMINAL = new Set(['recovered', 'closed']);

function statusRank(status) {
  return ORDER.indexOf(status);
}

/**
 * Move a report to a new status and append a row to status_history.
 *
 * Options:
 *   initial     - record a history row even when the status is unchanged. Used
 *                 when a report is first created so the timeline opens with
 *                 "Reported" rather than jumping straight to the mirror.
 *   forwardOnly - silently ignore moves that would go backwards in ORDER.
 *                 Automatic matching uses this so a report already under review
 *                 is never reset to "potential match".
 *   force       - skip both guards. Reserved for an explicit administrator
 *                 action, which is recorded in the audit log.
 */
async function setReportStatus(reportId, toStatus, actorId, note, options = {}) {
  if (!ORDER.includes(toStatus)) {
    const err = new Error(`Unknown status: ${toStatus}`);
    err.status = 400;
    throw err;
  }

  const rows = await query('SELECT status FROM reports WHERE id = ?', [reportId]);
  if (!rows[0]) return;
  const from = rows[0].status;

  const { force = false, forwardOnly = false, initial = false } = options;

  if (from === toStatus && !initial) return;

  if (!force) {
    if (TERMINAL.has(from)) {
      const err = new Error('This report is already resolved and its status cannot change.');
      err.status = 409;
      throw err;
    }
    if (forwardOnly && statusRank(toStatus) <= statusRank(from)) return;
  }

  await query('UPDATE reports SET status = ? WHERE id = ?', [toStatus, reportId]);
  await query(
    'INSERT INTO status_history (report_id, from_status, to_status, actor_id, note) VALUES (?, ?, ?, ?, ?)',
    [reportId, initial ? null : from, toStatus, actorId || null, note || null]
  );
}

module.exports = { setReportStatus, statusRank, ORDER, TERMINAL };