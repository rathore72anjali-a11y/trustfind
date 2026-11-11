/**
 * TrustFind end-to-end smoke test.
 *
 * Drives the real HTTP API against a real MySQL database and walks the whole
 * journey: register -> report -> match -> claim -> review -> recovery, plus QR,
 * the Hindi assistant, analytics, admin views and the security guards.
 *
 * Requirements: the API must be running and pointed at a database that has had
 * schema.sql + seed.sql applied.
 *
 *   cd backend && node tests/e2e-smoke.mjs
 *
 * Environment:
 *   API_URL   default http://127.0.0.1:5000/api
 *   SMTP is expected to be unconfigured so OTP codes are returned as devCode.
 *
 * The run makes a few hundred requests and registers several users. Rate limits
 * are in-memory per IP, so back-to-back runs can end in legitimate 429s; restart
 * the API or raise RATE_LIMIT_MAX / AUTH_RATE_LIMIT_MAX before a long session.
 */

import zlib from 'node:zlib';

const API = process.env.API_URL || 'http://127.0.0.1:5000/api';

let passed = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? ` -> ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

function section(title) {
  console.log(`\n=== ${title} ===`);
}

async function request(path, { method = 'GET', token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data };
}

/* --- tiny valid PNG builder so uploads contain a real image --------- */
function pngBuffer(r, g, b, size = 8) {
  const W = size;
  const H = size;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y += 1) {
    raw[y * (1 + W * 3)] = 0;
    for (let x = 0; x < W; x += 1) {
      const o = y * (1 + W * 3) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.concat([typeBuf, data]);
    let c = ~0;
    for (const byte of crcBuf) {
      c ^= byte;
      for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE((~c) >>> 0);
    return Buffer.concat([len, typeBuf, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function pngForm(field, buf, filename = 'photo.png') {
  const form = new FormData();
  form.append(field, new Blob([buf], { type: 'image/png' }), filename);
  return form;
}

async function main() {
  const stamp = Date.now();
  const loserEmail = `loser.${stamp}@trustfind.local`;
  const finderEmail = `finder.${stamp}@trustfind.local`;
  const password = 'Str0ngPass!23';

  section('health and public endpoints');
  {
    const { status, data } = await request('/health');
    check('GET /health returns ok', status === 200 && data.ok === true, `status ${status}`);
    const cats = await request('/reports/categories');
    check('GET /reports/categories lists categories', cats.status === 200 && Array.isArray(cats.data.categories));
  }

  section('registration, login, session');
  let loserToken;
  let finderToken;
  {
    const reg = await request('/auth/register', {
      method: 'POST',
      body: { email: loserEmail, password, fullName: 'Demo Loser' }
    });
    check('register new account', reg.status === 201 && Boolean(reg.data.token), `status ${reg.status}`);
    loserToken = reg.data.token;

    const dup = await request('/auth/register', {
      method: 'POST',
      body: { email: loserEmail, password, fullName: 'Duplicate' }
    });
    check('duplicate email is rejected with 409', dup.status === 409, `status ${dup.status}`);

    const weak = await request('/auth/register', {
      method: 'POST',
      body: { email: `weak.${stamp}@trustfind.local`, password: 'short', fullName: 'Weak' }
    });
    check('short password is rejected with 400', weak.status === 400, `status ${weak.status}`);

    const badLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: loserEmail, password: 'wrong-password' }
    });
    check('wrong password is rejected with 401', badLogin.status === 401, `status ${badLogin.status}`);

    const login = await request('/auth/login', { method: 'POST', body: { email: loserEmail, password } });
    check('login succeeds', login.status === 200 && Boolean(login.data.token), `status ${login.status}`);
    loserToken = login.data.token;

    const me = await request('/auth/me', { token: loserToken });
    check('GET /auth/me returns the account', me.status === 200 && me.data.user.email === loserEmail);
    check('privacy defaults are reported', me.data.user?.privacyHideEmail === true);

    const reg2 = await request('/auth/register', {
      method: 'POST',
      body: { email: finderEmail, password, fullName: 'Demo Finder Two' }
    });
    finderToken = reg2.data.token;
    check('second account registered', reg2.status === 201);
  }

  section('OTP verification');
  {
    const req = await request('/auth/otp/request', { method: 'POST', token: finderToken, body: { channel: 'email' } });
    check('OTP request succeeds', req.status === 200, `status ${req.status}`);
    const code = req.data.devCode;
    check('dev OTP code is exposed when SMTP is off', /^\d{6}$/.test(code || ''), `code ${code}`);

    const wrong = await request('/auth/otp/verify', { method: 'POST', token: finderToken, body: { code: '000000' } });
    check('wrong OTP is rejected', wrong.status === 400, `status ${wrong.status}`);

    const right = await request('/auth/otp/verify', { method: 'POST', token: finderToken, body: { code } });
    check('correct OTP verifies', right.status === 200, `status ${right.status}`);

    const meAfter = await request('/auth/me', { token: finderToken });
    check('otpVerifiedRecently flips to true', meAfter.data.otpVerifiedRecently === true);
  }

  section('reporting lost and found items with images');
  let lostId;
  let foundId;
  {
    const form = pngForm('photos', pngBuffer(30, 30, 30));
    form.append('reportType', 'lost');
    form.append('title', 'Black leather wallet near library');
    form.append('category', 'wallet');
    form.append('description', 'Lost a black leather wallet with student id inside near the central library steps');
    form.append('color', 'black');
    form.append('distinguishingFeatures', 'small tear on the coin pocket');
    form.append('privateVerificationNotes', 'contains my college id card');
    form.append('incidentDate', new Date().toISOString().slice(0, 10));
    form.append('locationName', 'Central Library steps');
    form.append('latitude', '22.7196');
    form.append('longitude', '75.8577');

    const created = await request('/reports', { method: 'POST', token: loserToken, form });
    check('lost report created with an image', created.status === 201 && Boolean(created.data.id), `status ${created.status}`);
    lostId = created.data.id;

    const form2 = pngForm('photos', pngBuffer(35, 33, 31));
    form2.append('reportType', 'found');
    form2.append('title', 'Leather wallet found on library stairs');
    form2.append('category', 'wallet');
    form2.append('description', 'Found a black leather wallet on the library stairs this morning, has a tear on one pocket');
    form2.append('color', 'black');
    form2.append('incidentDate', new Date().toISOString().slice(0, 10));
    form2.append('locationName', 'Central Library');
    form2.append('latitude', '22.7201');
    form2.append('longitude', '75.8572');

    const created2 = await request('/reports', { method: 'POST', token: finderToken, form: form2 });
    check('found report created with an image', created2.status === 201 && Boolean(created2.data.id), `status ${created2.status}`);
    foundId = created2.data.id;

    const noImages = new FormData();
    noImages.append('reportType', 'lost');
    noImages.append('title', 'No photo item');
    noImages.append('category', 'keys');
    noImages.append('description', 'Keys lost somewhere with enough description text');
    noImages.append('incidentDate', new Date().toISOString().slice(0, 10));
    noImages.append('locationName', 'Canteen');
    const noImg = await request('/reports', { method: 'POST', token: loserToken, form: noImages });
    check('report without an image is accepted', noImg.status === 201, `status ${noImg.status}`);

    const badCat = new FormData();
    badCat.append('reportType', 'lost');
    badCat.append('title', 'Bad category');
    badCat.append('category', 'spaceship');
    badCat.append('description', 'This should be rejected by validation');
    badCat.append('incidentDate', new Date().toISOString().slice(0, 10));
    badCat.append('locationName', 'Nowhere');
    const bad = await request('/reports', { method: 'POST', token: loserToken, form: badCat });
    check('invalid category is rejected with 400', bad.status === 400, `status ${bad.status}`);
  }

  section('upload validation returns 4xx, not 500');
  {
    const notAnImage = new FormData();
    notAnImage.append('photos', new Blob([Buffer.from('this is plainly not an image')], { type: 'image/png' }), 'fake.png');
    notAnImage.append('reportType', 'lost');
    notAnImage.append('title', 'Fake image upload');
    notAnImage.append('category', 'other');
    notAnImage.append('description', 'A file that claims to be a png but is not');
    notAnImage.append('incidentDate', new Date().toISOString().slice(0, 10));
    notAnImage.append('locationName', 'Test');
    const fake = await request('/reports', { method: 'POST', token: loserToken, form: notAnImage });
    check('non-image bytes are rejected with 400', fake.status === 400, `status ${fake.status}`);

    const tooBig = new FormData();
    tooBig.append('photos', new Blob([Buffer.alloc(9 * 1024 * 1024, 1)], { type: 'image/png' }), 'big.png');
    tooBig.append('reportType', 'lost');
    tooBig.append('title', 'Oversized upload');
    tooBig.append('category', 'other');
    tooBig.append('description', 'A nine megabyte file that exceeds the limit');
    tooBig.append('incidentDate', new Date().toISOString().slice(0, 10));
    tooBig.append('locationName', 'Test');
    const big = await request('/reports', { method: 'POST', token: loserToken, form: tooBig });
    check('oversized upload is rejected with 400 (not 500)', big.status === 400, `status ${big.status}`);
  }

  section('report listing, privacy and timeline');
  {
    const list = await request('/reports?limit=50');
    check('public listing returns items', list.status === 200 && Array.isArray(list.data.items));
    const target = list.data.items.find((i) => i.id === lostId);
    check('the lost report appears in the listing', Boolean(target));
    check('public listing masks the reporter name', target && /^Demo [A-Z]\.$/.test(target.reporterName || ''), `name ${target?.reporterName}`);
    check('public listing hides private notes', target && target.privateVerificationNotes === undefined);

    const asOwner = await request(`/reports/${lostId}`, { token: loserToken });
    check('owner sees private verification notes', asOwner.data.item?.privateVerificationNotes === 'contains my college id card');
    check('owner sees their own full name', Boolean(asOwner.data.item?.reporterNameFull));
    check('timeline starts at "reported"', asOwner.data.history?.[0]?.to_status === 'reported', JSON.stringify(asOwner.data.history?.[0]));

    const asOther = await request(`/reports/${lostId}`, { token: finderToken });
    check('a different user cannot see private notes', asOther.data.item?.privateVerificationNotes === undefined);
    check('a different user does not get the full name', asOther.data.item?.reporterNameFull === undefined);

    const images = asOwner.data.item?.images || [];
    check('report has one image with a URL', images.length === 1 && Boolean(images[0].url));
    if (images[0]) {
      const fileRes = await fetch(images[0].url);
      check('signed image URL serves the bytes', fileRes.status === 200 && fileRes.headers.get('content-type') === 'image/png');
      check('the reported storage_key is never exposed', images[0].storageKey === undefined);
      const tampered = await fetch(`${images[0].url}x`);
      check('a tampered file token is refused', tampered.status === 401, `status ${tampered.status}`);
    }

    const map = await request('/reports/map');
    check('map endpoint returns points', map.status === 200 && Array.isArray(map.data.points));
  }

  section('AI matching and explainability');
  let matchId;
  {
    const refresh = await request(`/matches/refresh/${foundId}`, { method: 'POST', token: finderToken });
    check('match refresh runs', refresh.status === 200, `status ${refresh.status}`);
    check('at least one match was evaluated', (refresh.data.evaluated || 0) > 0, JSON.stringify(refresh.data));

    const matches = await request('/matches', { token: loserToken });
    const found = (matches.data.matches || []).find(
      (m) => m.lostReportId === lostId && m.foundReportId === foundId
    );
    check('the wallet pair is suggested as a match', Boolean(found), `count ${matches.data.matches?.length}`);
    if (found) {
      matchId = found.id;
      check('combined score is within 0..1', found.scores.combined > 0 && found.scores.combined <= 1, String(found.scores.combined));
      check('score breakdown is present', ['image', 'category', 'text', 'color', 'location', 'date'].every((k) => typeof found.scores[k] === 'number'));
      check('explanation mentions it is not proof of ownership', /not proof of ownership/i.test(found.explanation || ''));
      check('response carries the disclaimer', /not proof of ownership/i.test(found.disclaimer || ''));
    }

    const secondRefresh = await request(`/matches/refresh/${foundId}`, { method: 'POST', token: finderToken });
    check('re-running the refresh creates no new matches', secondRefresh.data.newMatches === 0, JSON.stringify(secondRefresh.data));
  }

  section('claim submission with private questions');
  let claimId;
  {
    const questions = await request('/claims/questions');
    check('verification questions are published', questions.status === 200 && questions.data.questions.length >= 3);

    const noAnswer = new FormData();
    noAnswer.append('reportId', foundId);
    const withoutAnswers = await request('/claims', { method: 'POST', token: loserToken, form: noAnswer });
    check('claim without any answer is rejected', withoutAnswers.status === 400, `status ${withoutAnswers.status}`);

    const form = pngForm('evidence', pngBuffer(200, 200, 200), 'receipt.png');
    form.append('reportId', foundId);
    form.append(
      'answers',
      JSON.stringify([
        { question: 'What exact colour is the item?', answer: 'Black leather with a small tear on the coin pocket' },
        { question: 'What was inside?', answer: 'My college id card' }
      ])
    );
    form.append('additionalDetails', 'I can describe the tear in detail.');

    const claim = await request('/claims', { method: 'POST', token: loserToken, form });
    check('claim submitted with structured answers', claim.status === 201 && Boolean(claim.data.id), `status ${claim.status}`);
    claimId = claim.data.id;

    const own = await request(`/reports/${foundId}`, { token: finderToken });
    check('report moved to claim_submitted', own.data.item?.status === 'claim_submitted', `status ${own.data.item?.status}`);

    const asOwnerOfLost = await request(`/claims/${claimId}`, { token: loserToken });
    check('claimant can read their own answers', Array.isArray(asOwnerOfLost.data.claim?.answers) && asOwnerOfLost.data.claim.answers.length === 2);
    check('claim carries the OTP disclaimer', /not proof of ownership/i.test(asOwnerOfLost.data.claim?.otpDisclaimer || ''));

    const asFinder = await request(`/claims/${claimId}`, { token: finderToken });
    check('report owner can see the answers to judge them', Array.isArray(asFinder.data.claim?.answers) && asFinder.data.claim.answers.length === 2);

    const outsider = await request('/auth/register', {
      method: 'POST',
      body: { email: `nosy.${stamp}@trustfind.local`, password, fullName: 'Nosy Person' }
    });
    const outsiderToken = outsider.data.token;
    const asOutsider = await request(`/claims/${claimId}`, { token: outsiderToken });
    check('an unrelated user cannot read the claim', asOutsider.status === 403, `status ${asOutsider.status}`);
    const outsiderList = await request('/reports?limit=50');
    const outsiderTarget = outsiderList.data.items.find((i) => i.id === lostId);
    check('an unrelated user sees no private notes in listings', outsiderTarget?.privateVerificationNotes === undefined);
  }

  section('moderator review and recovery workflow');
  let recoveryConfirmed = false;
  {
    const login = await request('/auth/login', { method: 'POST', body: { email: 'moderator@trustfind.local', password: 'Mod@123' } });
    const modToken = login.data.token;
    check('moderator login works', login.status === 200 && Boolean(modToken), `status ${login.status}`);

    const asUser = await request(`/claims/${claimId}/review`, { method: 'POST', token: loserToken, body: { status: 'approved' } });
    check('a normal user cannot review a claim', asUser.status === 403, `status ${asUser.status}`);

    const badDecision = await request(`/claims/${claimId}/review`, {
      method: 'POST',
      token: modToken,
      body: { status: 'banished' }
    });
    check('an invalid review decision is rejected', badDecision.status === 400, `status ${badDecision.status}`);

    const review = await request(`/claims/${claimId}/review`, {
      method: 'POST',
      token: modToken,
      body: { status: 'approved', notes: 'Answers match the reported tear.' }
    });
    check('moderator approves the claim', review.status === 200, `status ${review.status}`);

    const afterReview = await request(`/reports/${foundId}`, { token: finderToken });
    check('report advanced to return_arranged', afterReview.data.item?.status === 'return_arranged', `status ${afterReview.data.item?.status}`);

    const recovery = await request(`/recovery/${foundId}`, { token: finderToken });
    check('recovery record exists', recovery.status === 200 && Boolean(recovery.data.recovery), `status ${recovery.status}`);

    const partial = await request(`/recovery/${foundId}/confirm`, { method: 'POST', token: loserToken, body: {} });
    check('one party confirms without completing recovery', partial.status === 200 && partial.data.recovered === false);

    const rest = await request(`/recovery/${foundId}/confirm`, { method: 'POST', token: finderToken, body: { notes: 'Handed over at the library desk.' } });
    check('second party confirmation completes recovery', rest.status === 200 && rest.data.recovered === true, JSON.stringify(rest.data));
    recoveryConfirmed = rest.data.recovered === true;

    const finalReport = await request(`/reports/${foundId}`, { token: finderToken });
    check('report is now recovered', finalReport.data.item?.status === 'recovered', `status ${finalReport.data.item?.status}`);

    const lateClaim = await request('/claims', {
      method: 'POST',
      token: (await request('/auth/login', { method: 'POST', body: { email: `nosy.${stamp}@trustfind.local`, password } })).data.token,
      body: { reportId: foundId, distinguishingAnswers: 'I want this too' }
    });
    check('a resolved item refuses new claims', lateClaim.status === 409, `status ${lateClaim.status}`);
  }

  section('workflow integrity: matching must not regress a report');
  {
    const third = await request('/auth/register', {
      method: 'POST',
      body: { email: `third.${stamp}@trustfind.local`, password, fullName: 'Third Person' }
    });
    const thirdToken = third.data.token;
    const form = new FormData();
    form.append('reportType', 'found');
    form.append('title', 'Another black wallet found');
    form.append('category', 'wallet');
    form.append('description', 'Found another black leather wallet near the library stairs with a tear');
    form.append('color', 'black');
    form.append('incidentDate', new Date().toISOString().slice(0, 10));
    form.append('locationName', 'Central Library steps');
    form.append('latitude', '22.7196');
    form.append('longitude', '75.8577');
    const created = await request('/reports', { method: 'POST', token: thirdToken, form });
    check('a matching found report can still be filed', created.status === 201, `status ${created.status}`);

    const refresh = await request(`/matches/refresh/${created.data.id}`, { method: 'POST', token: thirdToken });
    check('matching runs against the recovered report', refresh.status === 200, `status ${refresh.status}`);

    const stillRecovered = await request(`/reports/${foundId}`, { token: finderToken });
    check('recovered report was not pulled back by matching', stillRecovered.data.item?.status === 'recovered', `status ${stillRecovered.data.item?.status}`);
  }

  section('duplicate detection');
  {
    const form = new FormData();
    form.append('reportType', 'lost');
    form.append('title', 'Black leather wallet near library');
    form.append('category', 'wallet');
    form.append('description', 'Lost a black leather wallet with student id inside near the central library steps');
    form.append('color', 'black');
    form.append('incidentDate', new Date().toISOString().slice(0, 10));
    form.append('locationName', 'Central Library steps');
    const dup = await request('/reports', { method: 'POST', token: loserToken, form });
    check('a near-duplicate report is accepted', dup.status === 201, `status ${dup.status}`);

    const login = await request('/auth/login', { method: 'POST', body: { email: 'moderator@trustfind.local', password: 'Mod@123' } });
    // Matching runs after the 201 response, so give the background refresh a
    // moment before insisting the flag exists.
    let flagged = false;
    for (let attempt = 0; attempt < 10 && !flagged; attempt += 1) {
      const flags = await request('/admin/flags', { token: login.data.token });
      if (flags.status === 200) {
        flagged = (flags.data.duplicates || []).some(
          (d) => d.report_a === dup.data.id || d.report_b === dup.data.id
        );
      }
      if (!flagged) await new Promise((resolve) => setTimeout(resolve, 500));
    }
    check('the near-duplicate report is flagged for moderator review', flagged, dup.data.id);
  }

  section('QR registry and privacy-safe scan');
  {
    const create = await request('/qr', { method: 'POST', token: loserToken, body: { itemName: 'Blue water bottle', itemNotes: 'engraved with my initials' } });
    check('QR item registered', create.status === 201 && Boolean(create.data.token), `status ${create.status}`);
    check('QR data URL is returned', String(create.data.qrDataUrl || '').startsWith('data:image/png'));

    const scan = await request(`/qr/scan/${create.data.token}`);
    check('scanning an active code works', scan.status === 200 && scan.data.itemName === 'Blue water bottle', `status ${scan.status}`);
    check('scan keeps the owner hidden', scan.data.ownerHidden === true);
    check('scan does NOT leak the private hint', scan.data.foundReportHint?.notes === undefined, JSON.stringify(scan.data.foundReportHint));

    const disabled = await request(`/qr/${create.data.id}/disable`, { method: 'POST', token: loserToken });
    check('QR code can be disabled', disabled.status === 200);
    const afterDisable = await request(`/qr/scan/${create.data.token}`);
    check('a disabled code no longer resolves', afterDisable.status === 404, `status ${afterDisable.status}`);

    const replace = await request('/qr', { method: 'POST', token: loserToken, body: { itemName: 'Old umbrella' } });
    const replaced = await request(`/qr/${replace.data.id}/replace`, { method: 'POST', token: loserToken });
    check('QR code can be replaced', replaced.status === 200 && replaced.data.token !== replace.data.token);
    const oldScan = await request(`/qr/scan/${replace.data.token}`);
    const newScan = await request(`/qr/scan/${replaced.data.token}`);
    check('the replaced (old) code is dead', oldScan.status === 404, `status ${oldScan.status}`);
    check('the new code works', newScan.status === 200, `status ${newScan.status}`);
  }

  section('Hindi and English reporting assistant');
  {
    const login = await request('/auth/login', { method: 'POST', body: { email: loserEmail, password } });
    const token = login.data.token;
    const hi = await request('/assistant/parse', { method: 'POST', token, body: { text: 'मुझे एक काला बटुआ मिला लाइब्रेरी के पास' } });
    check('Hindi description is parsed', hi.status === 200 && hi.data.category === 'wallet', JSON.stringify(hi.data));
    check('Hindi is detected as Hindi', hi.data.language === 'hi');
    check('Hindi colour is detected', hi.data.color === 'काला', `color ${hi.data.color}`);
    check('assistant suggestions need review', hi.data.needsReview === true);

    const en = await request('/assistant/parse', { method: 'POST', token, body: { text: 'I lost a black phone near Central Library yesterday' } });
    check('English description is parsed', en.data.category === 'electronics' && en.data.reportType === 'lost');
    check('a stray time word is not left in the location', !/yesterday/i.test(en.data.locationName || ''), en.data.locationName);
  }

  section('analytics and admin dashboard');
  {
    const analytics = await request('/analytics', { token: loserToken });
    check('analytics responds', analytics.status === 200 && typeof analytics.data.totals === 'object');
    check('analytics reports real report counts', analytics.data.totals.reports > 0, JSON.stringify(analytics.data.totals));
    check('analytics includes category breakdown', Array.isArray(analytics.data.categories) && analytics.data.categories.length > 0);
    check('analytics includes a 30-day trend series', Array.isArray(analytics.data.trends));

    const anon = await request('/analytics');
    check('analytics requires authentication', anon.status === 401, `status ${anon.status}`);

    const login = await request('/auth/login', { method: 'POST', body: { email: 'admin@trustfind.local', password: 'Admin@123' } });
    const adminToken = login.data.token;
    check('admin login works', login.status === 200);

    const users = await request('/admin/users', { token: adminToken });
    check('admin can list users', users.status === 200 && users.data.users.length > 0);

    const asUserAdmin = await request('/admin/users', { token: loserToken });
    check('a normal user cannot list users', asUserAdmin.status === 403, `status ${asUserAdmin.status}`);

    const audit = await request('/admin/audit', { token: adminToken });
    check('admin can read the audit log', audit.status === 200 && audit.data.logs.length > 0);

    const badStatus = await request(`/admin/reports/${lostId}/status`, { method: 'POST', token: adminToken, body: { status: 'teleported' } });
    check('an invalid admin status is rejected with 400', badStatus.status === 400, `status ${badStatus.status}`);

    const goodStatus = await request(`/admin/reports/${lostId}/status`, { method: 'POST', token: adminToken, body: { status: 'under_review', note: 'under investigation' } });
    check('a valid admin status change works', goodStatus.status === 200, `status ${goodStatus.status}`);

    const orgs = await request('/admin/organizations', { token: adminToken });
    check('admin can list organizations', orgs.status === 200 && orgs.data.organizations.length > 0);
  }

  section('notifications');
  {
    const login = await request('/auth/login', { method: 'POST', body: { email: finderEmail, password } });
    const token = login.data.token;
    const list = await request('/notifications', { token });
    check('notifications list responds', list.status === 200 && Array.isArray(list.data.notifications));
    check('the finder received a match notification', list.data.notifications.some((n) => n.type === 'match'), `count ${list.data.notifications.length}`);

    const unread = list.data.notifications.filter((n) => !n.isRead);
    if (unread.length) {
      const read = await request(`/notifications/${unread[0].id}/read`, { method: 'POST', token });
      check('a notification can be marked read', read.status === 200);
    } else {
      check('a notification can be marked read', false, 'no unread notifications to test');
    }

    const all = await request('/notifications/read-all', { method: 'POST', token });
    check('read-all succeeds', all.status === 200);
    const after = await request('/notifications', { token });
    check('all notifications are now read', after.data.notifications.every((n) => n.isRead));
  }

  section('privacy-protecting contact');
  {
    const login = await request('/auth/login', { method: 'POST', body: { email: `third.${stamp}@trustfind.local`, password } });
    const token = login.data.token;
    const thread = await request('/messages/threads', { method: 'POST', token, body: { reportId: lostId, body: 'Is this still missing? I may have seen it.' } });
    check('a contact thread can be opened', thread.status === 201 && Boolean(thread.data.threadId), `status ${thread.status}`);
    check('contact response hides contact details', /not shared/i.test(thread.data.notice || ''), thread.data.notice);

    const list = await request('/messages/threads', { token });
    check('threads list responds', list.status === 200 && list.data.threads.length > 0);
    const read = await request(`/messages/threads/${thread.data.threadId}`, { token });
    check('thread messages are readable by a participant', read.status === 200 && read.data.messages.length > 0);
    check('messages do not expose sender email', !JSON.stringify(read.data.messages).includes('@trustfind.local'));
  }

  section('organizations and data isolation');
  {
    const login = await request('/auth/login', { method: 'POST', body: { email: loserEmail, password } });
    const token = login.data.token;
    const orgs = await request('/organizations', { token });
    check('organizations list responds', orgs.status === 200 && orgs.data.organizations.length > 0);
    const orgId = orgs.data.organizations[0].id;

    const join = await request(`/organizations/${orgId}/join`, { method: 'POST', token });
    check('joining an existing organization works', join.status === 200, `status ${join.status}`);

    const missing = await request('/organizations/999999/join', { method: 'POST', token });
    check('joining a non-existent organization is refused', missing.status === 404, `status ${missing.status}`);

    const members = await request(`/organizations/${orgId}/members`, { token });
    check('members list responds', members.status === 200 && Array.isArray(members.data.members));
    check('members list hides emails from ordinary members', members.data.members.every((m) => m.email === null), JSON.stringify(members.data.members?.[0]));

    const scoped = await request(`/reports?orgId=${orgId}&limit=50`);
    check('reports can be scoped to one organization', scoped.status === 200 && Array.isArray(scoped.data.items));
  }

  section('settings and privacy controls');
  {
    const login = await request('/auth/login', { method: 'POST', body: { email: loserEmail, password } });
    const token = login.data.token;

    const updated = await request('/auth/me', {
      method: 'PATCH',
      token,
      body: {
        fullName: 'Demo Loser Renamed',
        privacyHideEmail: false,
        preferences: { inApp: true, emailMatches: false, emailClaims: true, emailRecovery: true }
      }
    });
    check('profile update works', updated.status === 200 && updated.data.user.fullName === 'Demo Loser Renamed', `status ${updated.status}`);
    check('privacy flag is persisted', updated.data.user.privacyHideEmail === false);

    const me = await request('/auth/me', { token });
    check('notification preferences are returned', me.data.preferences?.email_matches === 0, JSON.stringify(me.data.preferences));

    const badPw = await request('/auth/me', { method: 'PATCH', token, body: { currentPassword: 'nope', newPassword: 'BrandNewPass!9' } });
    check('changing password with a wrong current password is refused', badPw.status === 400, `status ${badPw.status}`);
  }

  section('session revocation on logout');
  {
    const login = await request('/auth/login', { method: 'POST', body: { email: finderEmail, password } });
    const token = login.data.token;
    const before = await request('/auth/me', { token });
    check('a fresh token works', before.status === 200, `status ${before.status}`);

    const out = await request('/auth/logout', { method: 'POST', token });
    check('logout succeeds', out.status === 200, `status ${out.status}`);

    const after = await request('/auth/me', { token });
    check('the logged-out token is rejected', after.status === 401, `status ${after.status}`);
  }

  section('account deletion');
  {
    const email = `deleteme.${stamp}@trustfind.local`;
    const reg = await request('/auth/register', { method: 'POST', body: { email, password, fullName: 'Delete Me' } });
    const token = reg.data.token;

    const wrong = await request('/auth/me', { method: 'DELETE', token, body: { password: 'not-it' } });
    check('deletion with a wrong password is refused', wrong.status === 400, `status ${wrong.status}`);

    const gone = await request('/auth/me', { method: 'DELETE', token, body: { password } });
    check('account deletion succeeds', gone.status === 200, `status ${gone.status}`);

    const relogin = await request('/auth/login', { method: 'POST', body: { email, password } });
    check('a deleted account can no longer sign in', relogin.status === 401, `status ${relogin.status}`);
  }

  section('error handling');
  {
    const missing = await request('/definitely-not-a-route');
    check('unknown routes return a clean 404', missing.status === 404 && typeof missing.data.error === 'string');
    const unauth = await request('/reports', { method: 'POST', body: {} });
    check('posting a report without a token is 401', unauth.status === 401, `status ${unauth.status}`);
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`passed: ${passed}   failed: ${failures.length}`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log(recoveryConfirmed ? 'Full workflow verified end to end.' : 'Completed with an unexpected workflow state.');
}

main().catch((err) => {
  console.error('\nSmoke test crashed:', err);
  process.exit(1);
});