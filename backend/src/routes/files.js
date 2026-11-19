const express = require('express');
const storage = require('../services/storage');

const router = express.Router();

router.get('/:token', async (req, res, next) => {
  try {
    const key = storage.resolveSignedToken(req.params.token);
    if (!key) return res.status(401).json({ error: 'File link expired or invalid.' });
    const buf = await storage.getObjectBuffer(key);
    const ext = String(key).split('.').pop().toLowerCase();
    const mime =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : ext === 'gif'
            ? 'image/gif'
            : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    // Uploaded evidence must never execute as a document in the browser.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
