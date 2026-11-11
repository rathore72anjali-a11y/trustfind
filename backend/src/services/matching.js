const config = require('../config');
const { query } = require('../db');
const { jaccard, colorScore, dateScore, locationScore } = require('../utils/ids');
const { setReportStatus } = require('./status');
const { notify } = require('./notifications');
const storage = require('./storage');

async function callAi(pathname, payload) {
  const url = `${config.aiServiceUrl}${pathname}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`AI service ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function imagePairScore(reportA, reportB) {
  const imgsA = await query('SELECT storage_key FROM item_images WHERE report_id = ? LIMIT 3', [reportA.id]);
  const imgsB = await query('SELECT storage_key FROM item_images WHERE report_id = ? LIMIT 3', [reportB.id]);
  if (!imgsA.length || !imgsB.length) return { score: 0.25, source: 'no-images' };

  try {
    const buffersA = [];
    const buffersB = [];
    for (const img of imgsA) {
      const buf = await storage.getObjectBuffer(img.storage_key);
      buffersA.push(Buffer.from(buf).toString('base64'));
    }
    for (const img of imgsB) {
      const buf = await storage.getObjectBuffer(img.storage_key);
      buffersB.push(Buffer.from(buf).toString('base64'));
    }
    const result = await callAi('/compare-images', { images_a: buffersA, images_b: buffersB });
    return { score: Number(result.score) || 0, source: result.backend || 'ai' };
  } catch (err) {
    return { score: 0.3, source: `local-fallback:${err.message}` };
  }
}

async function textPairScore(a, b) {
  const local = jaccard(`${a.title} ${a.description} ${a.distinguishing_features}`, `${b.title} ${b.description} ${b.distinguishing_features}`);
  try {
    const result = await callAi('/compare-text', {
      text_a: `${a.title}. ${a.description}`,
      text_b: `${b.title}. ${b.description}`
    });
    const ai = Number(result.score);
    if (Number.isFinite(ai)) return (ai * 0.7 + local * 0.3);
  } catch {
    // local token overlap is the documented fallback
  }
  return local;
}

function explain(scores, lost, found) {
  const parts = [];
  if (scores.category >= 0.99) parts.push('same category');
  if (scores.image >= 0.6) parts.push('similar photographs');
  else if (scores.image >= 0.4) parts.push('some visual similarity');
  if (scores.text >= 0.45) parts.push('overlapping descriptions');
  if (scores.color >= 0.7) parts.push(`similar color (${lost.color || 'n/a'} / ${found.color || 'n/a'})`);
  if (scores.location >= 0.6) parts.push('nearby approximate locations');
  if (scores.date >= 0.7) parts.push('close incident dates');
  if (!parts.length) parts.push('weak overall similarity — review carefully');
  parts.push('This score is similarity, not proof of ownership.');
  return parts.join('; ');
}

function combine(scores) {
  const w = config.matchWeights;
  return (
    scores.image * w.image +
    scores.category * w.category +
    scores.text * w.text +
    scores.color * w.color +
    scores.location * w.location +
    scores.date * w.date
  );
}

async function compareReports(lost, found) {
  const image = await imagePairScore(lost, found);
  const text = await textPairScore(lost, found);
  const scores = {
    image: image.score,
    category: lost.category === found.category ? 1 : 0.1,
    text,
    color: colorScore(lost.color, found.color),
    location: locationScore(lost, found),
    date: dateScore(lost.incident_date, found.incident_date)
  };
  const combined = Number(combine(scores).toFixed(4));
  return {
    scores,
    combined,
    explanation: explain(scores, lost, found),
    imageSource: image.source
  };
}

async function saveSuggestion(lost, found, result) {
  // Only announce a match the first time it appears, otherwise every refresh
  // would re-notify both parties about the same pair. Neither `affectedRows`
  // (2 on insert, 1 on an identical update) nor `insertId` is a dependable
  // newness signal under ON DUPLICATE KEY UPDATE, so check explicitly.
  const existing = await query(
    'SELECT id FROM potential_matches WHERE lost_report_id = ? AND found_report_id = ? LIMIT 1',
    [lost.id, found.id]
  );
  const isNewPair = !existing.length;

  await query(
    `INSERT INTO potential_matches
      (lost_report_id, found_report_id, image_score, category_score, text_score, color_score, location_score, date_score, combined_score, explanation)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       image_score = VALUES(image_score),
       category_score = VALUES(category_score),
       text_score = VALUES(text_score),
       color_score = VALUES(color_score),
       location_score = VALUES(location_score),
       date_score = VALUES(date_score),
       combined_score = VALUES(combined_score),
       explanation = VALUES(explanation)`,
    [
      lost.id,
      found.id,
      result.scores.image,
      result.scores.category,
      result.scores.text,
      result.scores.color,
      result.scores.location,
      result.scores.date,
      result.combined,
      result.explanation
    ]
  );

  const saved = { lostId: lost.id, foundId: found.id, score: result.combined, isNew: isNewPair };
  if (!isNewPair) return saved;

  // forwardOnly: never pull a report that is already under review or returned
  // back down to "potential match".
  await setReportStatus(lost.id, 'potential_match', null, 'AI match suggested', { forwardOnly: true });
  await setReportStatus(found.id, 'potential_match', null, 'AI match suggested', { forwardOnly: true });
  await notify(lost.reporter_id, {
    title: 'Potential match found',
    body: `A found item may match your lost report ${lost.public_id} (similarity ${result.combined}). This is not proof of ownership.`,
    type: 'match',
    link: `/matches?report=${lost.public_id}`,
    email: true
  });
  await notify(found.reporter_id, {
    title: 'Potential match found',
    body: `A lost report may match your found item ${found.public_id} (similarity ${result.combined}).`,
    type: 'match',
    link: `/matches?report=${found.public_id}`,
    email: true
  });
  return saved;
}

// Category agreement matters: the offline histogram model gives almost every
// studio photo a high score, so an image-only match between a wallet and a pair
// of headphones would otherwise look convincing. Cross-category suggestions
// still get through when the wording agrees strongly.
function isRelevantPair(lost, found, scores) {
  if (lost.category === found.category) return true;
  return scores.text >= 0.35;
}

// Scores one known pair through the same pipeline used by the live refresh.
// Useful for curated demo data, where scanning every candidate would bury the
// intended suggestions in noise.
async function suggestMatchForPair(lostId, foundId) {
  const rows = await query('SELECT * FROM reports WHERE id IN (?, ?)', [lostId, foundId]);
  const lost = rows.find((row) => row.id === Number(lostId) && row.report_type === 'lost');
  const found = rows.find((row) => row.id === Number(foundId) && row.report_type === 'found');
  if (!lost || !found) return null;
  if (['closed', 'recovered'].includes(lost.status) || ['closed', 'recovered'].includes(found.status)) {
    return null;
  }
  const result = await compareReports(lost, found);
  if (result.combined < 0.35 || !isRelevantPair(lost, found, result.scores)) return null;
  return saveSuggestion(lost, found, result);
}

async function refreshMatchesFor(reportId) {
  const rows = await query('SELECT * FROM reports WHERE id = ?', [reportId]);
  const report = rows[0];
  if (!report || report.status === 'closed' || report.status === 'recovered') return [];

  const opposite = report.report_type === 'lost' ? 'found' : 'lost';
  const candidates = await query(
    `SELECT * FROM reports
     WHERE report_type = ? AND id <> ? AND status NOT IN ('closed', 'recovered')
       AND (organization_id <=> ? OR organization_id IS NULL OR ? IS NULL)
     ORDER BY created_at DESC
     LIMIT 200`,
    [opposite, report.id, report.organization_id, report.organization_id]
  );

  const created = [];
  for (const other of candidates) {
    const lost = report.report_type === 'lost' ? report : other;
    const found = report.report_type === 'found' ? report : other;
    const result = await compareReports(lost, found);
    if (result.combined < 0.35 || !isRelevantPair(lost, found, result.scores)) continue;
    created.push(await saveSuggestion(lost, found, result));
  }

  await detectDuplicates(report, candidates.concat(await sameTypeOthers(report)));
  return created;
}

async function sameTypeOthers(report) {
  // Anyone can accidentally post the same item twice (for example a finder and a
  // desk clerk), so duplicates are compared across reporters, not just the author.
  return query(
    `SELECT * FROM reports
     WHERE report_type = ? AND id <> ? AND status NOT IN ('closed', 'recovered')
     ORDER BY created_at DESC
     LIMIT 200`,
    [report.report_type, report.id]
  );
}

async function detectDuplicates(report, others) {
  for (const other of others) {
    if (other.report_type !== report.report_type) continue;
    const text = jaccard(`${report.title} ${report.description}`, `${other.title} ${other.description}`);
    const cat = report.category === other.category ? 1 : 0;
    const date = dateScore(report.incident_date, other.incident_date);
    const score = Number((text * 0.55 + cat * 0.25 + date * 0.2).toFixed(4));
    if (score < 0.72) continue;
    const [a, b] = report.id < other.id ? [report.id, other.id] : [other.id, report.id];
    await query(
      `INSERT IGNORE INTO duplicate_flags (report_id, other_report_id, score, reason)
       VALUES (?, ?, ?, ?)`,
      [a, b, score, 'Similar category, wording, and date. A moderator should confirm whether this is a duplicate.']
    );
  }
}

module.exports = { refreshMatchesFor, compareReports, suggestMatchForPair };
