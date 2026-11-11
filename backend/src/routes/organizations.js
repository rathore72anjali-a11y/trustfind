const express = require('express');
const { query } = require('../db');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { requireFields } = require('../utils/validation');
const { uuid } = require('../utils/ids');
const { audit } = require('../services/audit');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT o.*, m.org_role, m.status AS membership_status
       FROM organizations o
       LEFT JOIN org_memberships m ON m.organization_id = o.id AND m.user_id = ?
       WHERE o.is_active = 1
       ORDER BY o.name`,
      [req.user.id]
    );
    res.json({
      organizations: rows.map((o) => ({
        id: o.id,
        publicId: o.public_id,
        name: o.name,
        slug: o.slug,
        type: o.org_type,
        description: o.description,
        city: o.city,
        myRole: o.org_role,
        membershipStatus: o.membership_status
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    requireFields(req.body, ['name', 'slug', 'orgType']);
    const publicId = uuid();
    const result = await query(
      `INSERT INTO organizations (public_id, name, slug, org_type, description, city, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        publicId,
        String(req.body.name).slice(0, 160),
        String(req.body.slug).toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80),
        req.body.orgType,
        req.body.description || null,
        req.body.city || null,
        req.user.id
      ]
    );
    await query(
      'INSERT INTO org_memberships (organization_id, user_id, org_role, status) VALUES (?, ?, ?, ?)',
      [result.insertId, req.user.id, 'org_admin', 'active']
    );
    await audit(req, 'org.create', 'organization', result.insertId);
    res.status(201).json({ id: result.insertId, publicId });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/join', requireAuth, async (req, res, next) => {
  try {
    const orgs = await query('SELECT id, is_active FROM organizations WHERE id = ?', [req.params.id]);
    if (!orgs[0] || !orgs[0].is_active) {
      return res.status(404).json({ error: 'That organization does not exist or is inactive.' });
    }
    await query(
      `INSERT INTO org_memberships (organization_id, user_id, org_role, status)
       VALUES (?, ?, 'member', 'active')
       ON DUPLICATE KEY UPDATE status = 'active'`,
      [orgs[0].id, req.user.id]
    );
    await audit(req, 'org.join', 'organization', orgs[0].id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/members', requireAuth, async (req, res, next) => {
  try {
    const membership = await query(
      'SELECT * FROM org_memberships WHERE organization_id = ? AND user_id = ? AND status = "active"',
      [req.params.id, req.user.id]
    );
    if (!membership[0] && req.user.role === 'user') {
      return res.status(403).json({ error: 'Join this organization first.' });
    }
    const rows = await query(
      `SELECT u.public_id, u.full_name, u.email, u.privacy_hide_email, m.org_role, m.status
       FROM org_memberships m JOIN users u ON u.id = m.user_id
       WHERE m.organization_id = ?`,
      [req.params.id]
    );
    const canSeeContacts = req.user.role !== 'user' || membership[0]?.org_role === 'org_admin';
    res.json({
      members: rows.map((m) => ({
        name: m.full_name,
        role: m.org_role,
        status: m.status,
        // A member's own privacy_hide_email setting always wins, even over an
        // org admin: turning it on must actually hide the address.
        email: canSeeContacts && !m.privacy_hide_email ? m.email : null
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/members/:userPublicId/role', requireAuth, async (req, res, next) => {
  try {
    const mine = await query(
      'SELECT * FROM org_memberships WHERE organization_id = ? AND user_id = ? AND org_role = "org_admin"',
      [req.params.id, req.user.id]
    );
    if (!mine[0] && req.user.role !== 'admin') return res.status(403).json({ error: 'Org admin only.' });
    const users = await query('SELECT id FROM users WHERE public_id = ?', [req.params.userPublicId]);
    if (!users[0]) return res.status(404).json({ error: 'User not found.' });
    await query('UPDATE org_memberships SET org_role = ? WHERE organization_id = ? AND user_id = ?', [
      req.body.orgRole === 'org_admin' ? 'org_admin' : 'member',
      req.params.id,
      users[0].id
    ]);
    await audit(req, 'org.member_role', 'organization', req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
