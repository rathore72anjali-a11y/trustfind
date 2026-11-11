const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { demoItems, demoMatchPairs } = require('../src/data/demoItems');
const { CATEGORIES } = require('../src/utils/validation');

const IMAGE_DIR = path.resolve(__dirname, '../../frontend/public/assets/items');

test('demo catalogue has at least 40 complete, separate records', () => {
  assert.ok(demoItems.length >= 40, `only ${demoItems.length} demo records`);
  assert.equal(new Set(demoItems.map((item) => item.publicId)).size, demoItems.length);
  assert.equal(new Set(demoItems.map((item) => item.image)).size, demoItems.length);
  assert.ok(demoItems.some((item) => item.type === 'lost'));
  assert.ok(demoItems.some((item) => item.type === 'found'));

  for (const item of demoItems) {
    assert.match(item.publicId, /^TF[LF]-DEMO-\d{4}$/, item.publicId);
    assert.equal(item.publicId.startsWith('TFL') ? 'lost' : 'found', item.type, item.publicId);
    assert.ok(CATEGORIES.includes(item.category), `${item.publicId} has invalid category ${item.category}`);
    for (const field of ['title', 'color', 'description', 'features', 'image']) {
      assert.ok(String(item[field] || '').trim(), `${item.publicId} is missing ${field}`);
    }
    assert.ok(item.location?.name, `${item.publicId} is missing a location`);
    assert.ok(Number.isInteger(item.daysAgo) && item.daysAgo >= 0, `${item.publicId} has no age`);
    assert.ok(['user', 'finder'].includes(item.reporter), `${item.publicId} has an unknown reporter`);
  }
});

test('every demo record points at a real local photo', () => {
  for (const item of demoItems) {
    const file = path.join(IMAGE_DIR, item.image);
    assert.ok(fs.existsSync(file), `${item.image} is missing`);
    assert.ok(fs.statSync(file).size > 1024, `${item.image} looks empty`);
    assert.match(item.image, /\.webp$/, `${item.image} must be the stored WebP asset`);
  }
});

test('demo match pairs reference opposite-type demo records', () => {
  const byId = new Map(demoItems.map((item) => [item.publicId, item]));
  assert.ok(demoMatchPairs.length >= 3);
  for (const pair of demoMatchPairs) {
    assert.equal(byId.get(pair.lost)?.type, 'lost', `missing lost record ${pair.lost}`);
    assert.equal(byId.get(pair.found)?.type, 'found', `missing found record ${pair.found}`);
    assert.equal(byId.get(pair.lost)?.category, byId.get(pair.found)?.category);
  }
});
