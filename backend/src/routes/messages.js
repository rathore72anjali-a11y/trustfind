const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { requireFields } = require('../utils/validation');
const { notify } = require('../services/notifications');

const router = express.Router();

router.post('/threads', requireAuth, async (req, res, next) => {
  try {
    requireFields(req.body, ['reportId', 'body']);
    const reports = await query('SELECT * FROM reports WHERE public_id = ?', [req.body.reportId]);
    if (!reports[0]) return res.status(404).json({ error: 'Report not found.' });
    const report = reports[0];
    if (report.reporter_id === req.user.id) {
      return res.status(400).json({ error: 'You already own this report.' });
    }
    const existing = await query(
      'SELECT * FROM contact_threads WHERE report_id = ? AND requester_id = ?',
      [report.id, req.user.id]
    );
    let threadId = existing[0]?.id;
    if (!threadId) {
      const result = await query(
        'INSERT INTO contact_threads (report_id, requester_id, owner_id) VALUES (?, ?, ?)',
        [report.id, req.user.id, report.reporter_id]
      );
      threadId = result.insertId;
    }
    await query('INSERT INTO messages (thread_id, sender_id, body) VALUES (?, ?, ?)', [
      threadId,
      req.user.id,
      String(req.body.body).slice(0, 2000)
    ]);
    await notify(report.reporter_id, {
      title: 'Private message about your report',
      body: 'Someone contacted you through TrustFind. Email and phone stay hidden.',
      type: 'message',
      link: '/messages'
    });
    res.status(201).json({ threadId, notice: 'Contact details are not shared. Keep conversation inside TrustFind.' });
  } catch (err) {
    next(err);
  }
});

router.get('/threads', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT t.id, t.status, t.created_at, r.public_id AS report_id, r.title,
              (SELECT body FROM messages m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_message
       FROM contact_threads t
       JOIN reports r ON r.id = t.report_id
       WHERE t.requester_id = ? OR t.owner_id = ?
       ORDER BY t.id DESC`,
      [req.user.id, req.user.id]
    );
    res.json({ threads: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/threads/:id', requireAuth, async (req, res, next) => {
  try {
    const threads = await query('SELECT * FROM contact_threads WHERE id = ?', [req.params.id]);
    if (!threads[0]) return res.status(404).json({ error: 'Thread not found.' });
    const t = threads[0];
    if (t.requester_id !== req.user.id && t.owner_id !== req.user.id && req.user.role === 'user') {
      return res.status(403).json({ error: 'Not allowed.' });
    }
    const messages = await query(
      `SELECT m.id, m.body, m.created_at, u.full_name AS sender_name, u.id AS sender_numeric
       FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.thread_id = ? ORDER BY m.id`,
      [t.id]
    );
    res.json({
      thread: { id: t.id, status: t.status },
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        createdAt: m.created_at,
        senderName: m.sender_name,
        mine: m.sender_numeric === req.user.id
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.post('/threads/:id', requireAuth, async (req, res, next) => {
  try {
    requireFields(req.body, ['body']);
    const threads = await query('SELECT * FROM contact_threads WHERE id = ?', [req.params.id]);
    if (!threads[0]) return res.status(404).json({ error: 'Thread not found.' });
    const t = threads[0];
    if (t.requester_id !== req.user.id && t.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Not allowed.' });
    }
    await query('INSERT INTO messages (thread_id, sender_id, body) VALUES (?, ?, ?)', [
      t.id,
      req.user.id,
      String(req.body.body).slice(0, 2000)
    ]);
    const other = t.requester_id === req.user.id ? t.owner_id : t.requester_id;
    await notify(other, {
      title: 'New private message',
      body: 'You have a new message in TrustFind.',
      type: 'message',
      link: '/messages'
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
