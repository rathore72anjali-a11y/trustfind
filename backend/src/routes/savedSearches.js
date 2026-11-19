const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { requireFields } = require('../utils/validation');
const { audit } = require('../services/audit');

const router = express.Router();
router.use(requireAuth);

const MAX_SAVED = 20;

router.get('/', async (req, res, next) => {
  try {
    const items = await query(
      'SELECT id, name, query_string, created_at FROM saved_searches WHERE user_id = ? ORDER BY id DESC',
      [req.user.id]
    );
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    requireFields(req.body, ['name', 'queryString']);
    const count = await query('SELECT COUNT(*) AS c FROM saved_searches WHERE user_id = ?', [req.user.id]);
    if (Number(count[0].c) >= MAX_SAVED) {
      return res.status(400).json({ error: `You can save up to ${MAX_SAVED} searches. Delete one first.` });
    }
    const result = await query(
      'INSERT INTO saved_searches (user_id, name, query_string) VALUES (?, ?, ?)',
      [req.user.id, String(req.body.name).slice(0, 120), String(req.body.queryString).slice(0, 500)]
    );
    await audit(req, 'saved_search.create', 'saved_search', result.insertId);
    res.status(201).json({ id: result.insertId, ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM saved_searches WHERE id = ? AND user_id = ?', [
      Number(req.params.id),
      req.user.id
    ]);
    await audit(req, 'saved_search.delete', 'saved_search', req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
