const { query } = require('../db');
const { sendMail } = require('./mailer');

async function notify(userId, { title, body, type, link, email = false }) {
  const prefsRows = await query('SELECT * FROM notification_preferences WHERE user_id = ?', [userId]);
  const prefs = prefsRows[0] || {
    in_app: 1,
    email_matches: 1,
    email_claims: 1,
    email_recovery: 1
  };
  if (prefs.in_app) {
    await query(
      'INSERT INTO notifications (user_id, title, body, type, link) VALUES (?, ?, ?, ?, ?)',
      [userId, title, body, type, link || null]
    );
  }
  const emailWanted =
    email &&
    ((type === 'match' && prefs.email_matches) ||
      (type === 'claim' && prefs.email_claims) ||
      (type === 'recovery' && prefs.email_recovery) ||
      type === 'account');
  if (emailWanted) {
    const users = await query('SELECT email, full_name FROM users WHERE id = ?', [userId]);
    if (users[0]) {
      await sendMail({
        to: users[0].email,
        subject: title,
        text: body
      });
      await query(
        'UPDATE notifications SET email_sent = 1 WHERE user_id = ? AND title = ? ORDER BY id DESC LIMIT 1',
        [userId, title]
      );
    }
  }
}

module.exports = { notify };
