const express = require('express');
const { query } = require('../db');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { audit } = require('../services/audit');
const { setReportStatus, ORDER } = require('../services/status');

const router = express.Router();
router.use(requireAuth, requireRoles('moderator', 'admin'));

router.get('/users', requireRoles('admin'), async (_req, res, next) => {
  try {
    const rows = await query(
      `SELECT public_id, email, full_name, role, is_active, email_verified, created_at, last_login_at
       FROM users WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 200`
    );
    res.json({ users: rows });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:publicId', requireRoles('admin'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM users WHERE public_id = ?', [req.params.publicId]);
    if (!rows[0]) return res.status(404).json({ error: 'User not found.' });
    const role = ['user', 'moderator', 'admin'].includes(req.body.role) ? req.body.role : rows[0].role;
    const active = req.body.isActive === undefined ? rows[0].is_active : req.body.isActive ? 1 : 0;
    await query('UPDATE users SET role = ?, is_active = ?, email_verified = ? WHERE id = ?', [
      role,
      active,
      req.body.emailVerified ? 1 : rows[0].email_verified,
      rows[0].id
    ]);
    await audit(req, 'admin.user_update', 'user', rows[0].id, { role, active });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/claims', async (_req, res, next) => {
  try {
    const rows = await query(
      `SELECT c.public_id, c.status, c.created_at, c.otp_email_verified, r.public_id AS report_id, r.title,
              u.full_name AS claimant
       FROM claims c
       JOIN reports r ON r.id = c.report_id
       JOIN users u ON u.id = c.claimant_id
       ORDER BY c.id DESC LIMIT 200`
    );
    res.json({ claims: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/flags', async (_req, res, next) => {
  try {
    const duplicates = await query(
      `SELECT d.*, a.public_id AS report_a, b.public_id AS report_b
       FROM duplicate_flags d
       JOIN reports a ON a.id = d.report_id
       JOIN reports b ON b.id = d.other_report_id
       ORDER BY d.id DESC LIMIT 100`
    );
    const fraud = await query(
      `SELECT f.*, u.email
       FROM fraud_flags f
       LEFT JOIN users u ON u.id = f.user_id
       ORDER BY f.id DESC LIMIT 100`
    );
    res.json({ duplicates, fraud });
  } catch (err) {
    next(err);
  }
});

router.post('/flags/:kind/:id', async (req, res, next) => {
  try {
    const kind = req.params.kind;
    if (kind !== 'fraud' && kind !== 'duplicate') {
      return res.status(400).json({ error: 'Flag kind must be fraud or duplicate.' });
    }
    const table = kind === 'fraud' ? 'fraud_flags' : 'duplicate_flags';
    const allowed = kind === 'fraud' ? ['open', 'reviewed', 'cleared'] : ['open', 'dismissed', 'confirmed'];
    if (!allowed.includes(req.body.status)) {
      return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
    }
    await query(`UPDATE ${table} SET status = ?, reviewed_by = ? WHERE id = ?`, [
      req.body.status,
      req.user.id,
      req.params.id
    ]);
    await audit(req, 'admin.flag_review', kind, req.params.id, { status: req.body.status });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/reports/:publicId/status', async (req, res, next) => {
  try {
    // An unvalidated value here previously reached the status ENUM and produced
    // a MySQL error instead of a clear message.
    if (!ORDER.includes(req.body.status)) {
      return res.status(400).json({ error: `status must be one of: ${ORDER.join(', ')}` });
    }
    const rows = await query('SELECT * FROM reports WHERE public_id = ?', [req.params.publicId]);
    if (!rows[0]) return res.status(404).json({ error: 'Report not found.' });
    // force: an administrator is explicitly correcting the workflow state, so
    // the terminal guard is bypassed and the change is recorded in the audit log.
    await setReportStatus(rows[0].id, req.body.status, req.user.id, req.body.note || 'Admin status change', {
      force: true
    });
    await audit(req, 'admin.report_status', 'report', rows[0].public_id, { status: req.body.status });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/audit', requireRoles('admin'), async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT a.*, u.email FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.id DESC LIMIT 200`
    );
    res.json({ logs: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/organizations', requireRoles('admin'), async (_req, res, next) => {
  try {
    const rows = await query('SELECT * FROM organizations ORDER BY id DESC');
    res.json({ organizations: rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
