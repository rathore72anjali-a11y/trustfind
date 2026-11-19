const express = require('express');
const QRCode = require('qrcode');
const config = require('../config');
const { query } = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { uuid, sha256, randomToken } = require('../utils/ids');
const { requireFields } = require('../utils/validation');
const { audit } = require('../services/audit');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT q.public_id, q.item_name, q.item_notes, q.token_hint, q.is_active, q.created_at,
              (SELECT COUNT(*) FROM qr_scans s WHERE s.qr_id = q.id) AS scan_count,
              (SELECT MAX(s.scanned_at) FROM qr_scans s WHERE s.qr_id = q.id) AS last_scanned_at
       FROM qr_registrations q
       WHERE q.owner_id = ?
       ORDER BY q.id DESC`,
      [req.user.id]
    );
    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    requireFields(req.body, ['itemName']);
    const token = randomToken(16);
    const publicId = uuid();
    await query(
      `INSERT INTO qr_registrations (public_id, owner_id, organization_id, item_name, item_notes, token_hash, token_hint)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        publicId,
        req.user.id,
        req.body.organizationId || null,
        String(req.body.itemName).slice(0, 160),
        req.body.itemNotes ? String(req.body.itemNotes).slice(0, 255) : null,
        sha256(token),
        token.slice(0, 8)
      ]
    );
    const scanUrl = `${config.appPublicUrl}/qr/scan/${token}`;
    const dataUrl = await QRCode.toDataURL(scanUrl);
    await audit(req, 'qr.create', 'qr', publicId);
    res.status(201).json({ id: publicId, token, scanUrl, qrDataUrl: dataUrl });
  } catch (err) {
    next(err);
  }
});

router.post('/:publicId/disable', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM qr_registrations WHERE public_id = ?', [req.params.publicId]);
    if (!rows[0]) return res.status(404).json({ error: 'QR item not found.' });
    if (rows[0].owner_id !== req.user.id && req.user.role === 'user') {
      return res.status(403).json({ error: 'Not allowed.' });
    }
    await query('UPDATE qr_registrations SET is_active = 0, disabled_at = NOW() WHERE id = ?', [rows[0].id]);
    await audit(req, 'qr.disable', 'qr', rows[0].public_id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:publicId/replace', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM qr_registrations WHERE public_id = ? AND owner_id = ?', [
      req.params.publicId,
      req.user.id
    ]);
    if (!rows[0]) return res.status(404).json({ error: 'QR item not found.' });
    const token = randomToken(16);
    const publicId = uuid();
    const result = await query(
      `INSERT INTO qr_registrations (public_id, owner_id, organization_id, item_name, item_notes, token_hash, token_hint)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        publicId,
        req.user.id,
        rows[0].organization_id,
        rows[0].item_name,
        rows[0].item_notes,
        sha256(token),
        token.slice(0, 8)
      ]
    );
    await query('UPDATE qr_registrations SET is_active = 0, disabled_at = NOW(), replaced_by = ? WHERE id = ?', [
      result.insertId,
      rows[0].id
    ]);
    const scanUrl = `${config.appPublicUrl}/qr/scan/${token}`;
    const qrDataUrl = await QRCode.toDataURL(scanUrl);
    res.json({ id: publicId, token, scanUrl, qrDataUrl });
  } catch (err) {
    next(err);
  }
});

router.get('/scan/:token', optionalAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM qr_registrations WHERE token_hash = ?', [sha256(req.params.token)]);
    if (!rows[0] || !rows[0].is_active) {
      return res.status(404).json({ error: 'This QR code is inactive or unknown.' });
    }
    await query('INSERT INTO qr_scans (qr_id, note) VALUES (?, ?)', [rows[0].id, 'public scan']);
    res.json({
      itemName: rows[0].item_name,
      privacySafe: true,
      ownerHidden: true,
      message: 'If you found this item, you can file a found report without seeing the owner’s contact details.',
      // item_notes is the owner's private hint and is deliberately withheld
      // from anyone who merely scans the code.
      foundReportHint: {
        title: rows[0].item_name
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
