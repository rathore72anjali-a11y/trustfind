const nodemailer = require('nodemailer');
const config = require('../config');

let transporter = null;
if (config.smtpConfigured) {
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined
  });
}

async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    console.log('[email:console]', { to, subject, text });
    return { mocked: true };
  }
  return transporter.sendMail({
    from: config.smtp.from,
    to,
    subject,
    text,
    html
  });
}

module.exports = { sendMail, emailEnabled: config.smtpConfigured };
