const express = require('express');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const { requireFields } = require('../utils/validation');

const router = express.Router();

router.post('/parse', requireAuth, async (req, res, next) => {
  try {
    requireFields(req.body, ['text']);
    const text = String(req.body.text).slice(0, 4000);
    try {
      const response = await fetch(`${config.aiServiceUrl}/parse-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      if (response.ok) {
        const data = await response.json();
        return res.json({ ...data, source: data.source || 'ai-service' });
      }
    } catch {
      // fall through to local parser
    }
    const local = localParse(text);
    res.json({ ...local, source: 'local-rules' });
  } catch (err) {
    next(err);
  }
});

function localParse(text) {
  const lower = text.toLowerCase();
  const type = /मिला|found|found this|pick(ed)? up/.test(lower) ? 'found' : 'lost';
  const categories = {
    electronics: /phone|mobile|laptop|earbuds|charger|फोन|मोबाइल|लैपटॉप/,
    wallet: /wallet|purse|बटुआ|पर्स/,
    'id-card': /id card|aadhaar|license|पहचान|आधार/,
    keys: /key|keys|चाबी/,
    bag: /bag|backpack|बैग/,
    clothing: /jacket|hoodie|shirt|jacket|जैकेट/,
    jewelry: /ring|necklace|watch|घड़ी|अंगूठी/,
    documents: /passport|notebook|document|दस्तावेज/,
    pet: /dog|cat|कुत्ता|बिल्ली/
  };
  let category = 'other';
  for (const [cat, re] of Object.entries(categories)) {
    if (re.test(lower)) {
      category = cat;
      break;
    }
  }
  // \b does not behave correctly around Devanagari vowel signs, so guard with
  // explicit lookarounds instead: (?<![A-Za-z0-9]) refuses to match inside a
  // longer Latin word while still matching "काला" on its own.
  const colorMatch = text.match(
    /(?<![A-Za-z0-9])(black|white|red|blue|green|yellow|brown|pink|gold|silver|grey|gray|orange|purple|काला|सफेद|लाल|नीला|हरा|पीला|भूरा)(?![A-Za-z0-9])/i
  );
  const dateMatch = text.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\b/);
  const locMatch = text.match(/(?:near|at|in|के पास|में|पर)\s+([A-Za-z\u0900-\u097F0-9 ]{3,40})/i);
  return {
    reportType: type,
    title: text.slice(0, 80),
    category,
    description: text,
    color: colorMatch ? colorMatch[1] : '',
    incidentDate: dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10),
    locationName: locMatch ? locMatch[1].trim() : '',
    distinguishingFeatures: '',
    needsReview: true,
    language: /[\u0900-\u097F]/.test(text) ? 'hi' : 'en'
  };
}

module.exports = router;
