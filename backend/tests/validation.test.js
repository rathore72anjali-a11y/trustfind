const test = require('node:test');
const assert = require('node:assert/strict');
const { isEmail, sanitizeReportPayload, validatePassword } = require('../src/utils/validation');
const { jaccard, colorScore, dateScore } = require('../src/utils/ids');

test('accepts valid email addresses', () => {
  assert.equal(isEmail('user@trustfind.local'), true);
  assert.equal(isEmail('nope'), false);
});

test('rejects short passwords', () => {
  assert.throws(() => validatePassword('short'), /at least 8/);
});

test('rejects common passwords even when long enough', () => {
  assert.throws(() => validatePassword('password123'), /too common/);
  assert.throws(() => validatePassword('letmein123'), /too common/);
});

test('requires a letter and a number', () => {
  assert.throws(() => validatePassword('abcdefghij'), /letter and one number/);
});

test('rejects a reused single character', () => {
  assert.throws(() => validatePassword('aaaaaaaa'), /repeat/);
});

test('accepts a strong password', () => {
  assert.doesNotThrow(() => validatePassword('Str0ngPass!23'));
});

test('sanitizes report payloads', () => {
  const payload = sanitizeReportPayload({
    title: 'Black wallet',
    category: 'wallet',
    description: 'Lost near library',
    incidentDate: '2026-10-23',
    locationName: 'Library',
    latitude: '22.7',
    longitude: '75.8'
  });
  assert.equal(payload.category, 'wallet');
  assert.equal(payload.latitude, 22.7);
});

test('rounds coordinates so a report cannot publish a doorstep', () => {
  const payload = sanitizeReportPayload({
    title: 'Black wallet',
    category: 'wallet',
    description: 'Lost near library',
    incidentDate: '2026-10-23',
    locationName: 'Library',
    latitude: '22.7196123',
    longitude: '75.8577123'
  });
  assert.equal(payload.latitude, 22.72);
  assert.equal(payload.longitude, 75.858);
});

test('text and color scores behave as expected', () => {
  assert.ok(jaccard('black leather wallet', 'black wallet leather') > 0.5);
  assert.equal(colorScore('black', 'black'), 1);
  assert.ok(dateScore('2026-10-23', '2026-10-24') >= 0.8);
  assert.equal(dateScore('not-a-date', '2026-10-23'), 0.2);
});
