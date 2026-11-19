const express = require('express');
const multer = require('multer');
const { query } = require('../db');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { requireFields, validateImageFile, normaliseAnswers, parseAnswers, VERIFICATION_QUESTIONS } = require('../utils/validation');
const { uuid } = require('../utils/ids');
const storage = require('../services/storage');
const { audit } = require('../services/audit');
const { setReportStatus } = require('../services/status');
const { notify } = require('../services/notifications');
const { evaluateClaimFraud } = require('../services/fraud');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 5 } });
const router = express.Router();

// The private question set a claimant is asked. Owners answer the same set when
// filing a report, and a moderator compares the two. Never shown publicly.
router.get('/questions', (_req, res) => {
  res.json({
    questions: VERIFICATION_QUESTIONS,
    notice: 'These answers are private. Only the report owner and moderators can read them.'
  });
});

router.post('/', requireAuth, upload.array('evidence', 5), async (req, res, next) => {
  try {
    requireFields(req.body, ['reportId']);
    const answers = normaliseAnswers(req.body);
    if (!answers) {
      return res.status(400).json({ error: 'Please answer at least one distinguishing-feature question.' });
    }
    const reports = await query('SELECT * FROM reports WHERE public_id = ?', [req.body.reportId]);
    if (!reports[0]) return res.status(404).json({ error: 'Report not found.' });
    const report = reports[0];
    if (report.reporter_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot claim your own report.' });
    }
    // A resolved item must not attract new claims; recovering it twice is
    // usually a mistake or an attempt at fraud.
    if (report.status === 'recovered' || report.status === 'closed') {
      return res.status(409).json({ error: 'This item is already resolved and cannot accept new claims.' });
    }
    const files = req.files || [];
    files.forEach(validateImageFile);
    const publicId = uuid();
    const result = await query(
      `INSERT INTO claims (public_id, report_id, claimant_id, match_id, distinguishing_answers, additional_details, otp_email_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        publicId,
        report.id,
        req.user.id,
        req.body.matchId || null,
        answers,
        req.body.additionalDetails ? String(req.body.additionalDetails).slice(0, 2000) : null,
        req.user.email_verified ? 1 : 0
      ]
    );
    for (const file of files) {
      const key = storage.objectKey(`claims/${publicId}`, file.originalname, file.mimetype);
      await storage.putObject(key, file.buffer, file.mimetype);
      await query(
        `INSERT INTO claim_evidence (claim_id, storage_key, original_name, mime_type, byte_size)
         VALUES (?, ?, ?, ?, ?)`,
        [result.insertId, key, file.originalname, file.mimetype, file.size]
      );
    }
    await setReportStatus(report.id, 'claim_submitted', req.user.id, 'Claim submitted');
    await evaluateClaimFraud(req.user.id, result.insertId, report.id);
    await notify(report.reporter_id, {
      title: 'A claim was submitted',
      body: `Someone submitted a claim on ${report.public_id}. A moderator will review private answers. Email/OTP checks identity of an address, not ownership.`,
      type: 'claim',
      link: `/claims/${publicId}`,
      email: true
    });
    await audit(req, 'claim.submit', 'claim', publicId);
    res.status(201).json({
      id: publicId,
      notice: 'Email verification confirms control of an inbox, not ownership of the item.'
    });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT c.*, r.public_id AS report_public_id, r.title
       FROM claims c JOIN reports r ON r.id = c.report_id
       WHERE c.claimant_id = ?
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json({
      claims: rows.map((c) => ({
        id: c.public_id,
        reportId: c.report_public_id,
        title: c.title,
        status: c.status,
        createdAt: c.created_at,
        reviewerNotes: c.reviewer_notes
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:publicId', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT c.*, r.public_id AS report_public_id, r.title, r.reporter_id, r.private_verification_notes
       FROM claims c JOIN reports r ON r.id = c.report_id
       WHERE c.public_id = ?`,
      [req.params.publicId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Claim not found.' });
    const c = rows[0];
    const privileged = req.user.role === 'admin' || req.user.role === 'moderator';
    const involved = req.user.id === c.claimant_id || req.user.id === c.reporter_id;
    if (!privileged && !involved) return res.status(403).json({ error: 'Not allowed.' });
    const evidence = await query('SELECT id, original_name, mime_type, storage_key FROM claim_evidence WHERE claim_id = ?', [
      c.id
    ]);
    // Answers and evidence are private to the two parties involved and to
    // moderators: the claimant wrote them, so they must be able to read them
    // back, and the report owner needs them to assess the claim.
    const isClaimant = req.user.id === c.claimant_id;
    const evidenceOut = [];
    if (privileged || isClaimant || req.user.id === c.reporter_id) {
      for (const e of evidence) {
        evidenceOut.push({
          id: e.id,
          originalName: e.original_name,
          mimeType: e.mime_type,
          url: await storage.signedUrlFor(req, e.storage_key)
        });
      }
    }
    const canSeeAnswers = Boolean(privileged || isClaimant || req.user.id === c.reporter_id);
    res.json({
      claim: {
        id: c.public_id,
        reportId: c.report_public_id,
        title: c.title,
        status: c.status,
        additionalDetails: c.additional_details,
        answers: canSeeAnswers ? parseAnswers(c.distinguishing_answers) : [],
        distinguishingAnswers: canSeeAnswers ? c.distinguishing_answers : null,
        answersHidden: !canSeeAnswers,
        reviewerNotes: c.reviewer_notes,
        otpEmailVerified: Boolean(c.otp_email_verified),
        otpDisclaimer: 'Email verification is not proof of ownership.',
        evidence: evidenceOut,
        createdAt: c.created_at
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:publicId/review', requireAuth, requireRoles('moderator', 'admin'), async (req, res, next) => {
  try {
    const decision = req.body.status;
    if (!['approved', 'rejected', 'needs_info', 'disputed'].includes(decision)) {
      return res.status(400).json({ error: 'Invalid decision.' });
    }
    const rows = await query(
      `SELECT c.*, r.id AS rid, r.public_id AS report_public_id, r.reporter_id, r.report_type
       FROM claims c JOIN reports r ON r.id = c.report_id WHERE c.public_id = ?`,
      [req.params.publicId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Claim not found.' });
    const c = rows[0];
    await query(
      'UPDATE claims SET status = ?, reviewer_id = ?, reviewer_notes = ?, decision_at = NOW() WHERE id = ?',
      [decision, req.user.id, req.body.notes || null, c.id]
    );
    if (decision === 'approved') {
      // The claim is normally made against a *found* report, so the claimant is
      // the person asserting ownership (the loser) and the reporter is the
      // finder. Getting these the right way round matters because the recovery
      // record, analytics and notifications all key off them.
      const lostUserId = c.report_type === 'found' ? c.claimant_id : c.reporter_id;
      const foundUserId = c.report_type === 'found' ? c.reporter_id : c.claimant_id;
      await setReportStatus(c.rid, 'under_review', req.user.id, 'Claim approved, arranging return');
      await setReportStatus(c.rid, 'return_arranged', req.user.id, 'Return can be arranged');
      await query(
        `INSERT INTO recovery_records (public_id, report_id, claim_id, lost_user_id, found_user_id, moderator_id, handover_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE claim_id = VALUES(claim_id), moderator_id = VALUES(moderator_id)`,
        [
          require('crypto').randomUUID(),
          c.rid,
          c.id,
          lostUserId,
          foundUserId,
          req.user.id,
          req.body.notes || null
        ]
      );
    } else if (decision === 'needs_info' || decision === 'disputed') {
      await setReportStatus(c.rid, 'under_review', req.user.id, decision);
    }
    await notify(c.claimant_id, {
      title: `Claim ${decision.replace('_', ' ')}`,
      body: req.body.notes || `Your claim on ${c.report_public_id} is now ${decision}.`,
      type: 'claim',
      link: `/claims/${c.public_id}`,
      email: true
    });
    await audit(req, 'claim.review', 'claim', c.public_id, { decision });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
