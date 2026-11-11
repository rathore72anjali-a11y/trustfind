const cron = require('node-cron');
const { query } = require('../db');
const { notify } = require('../services/notifications');

function startJobs() {
  cron.schedule('0 9 * * *', async () => {
    try {
      const rows = await query(
        `SELECT r.id, r.public_id, r.reporter_id, r.title
         FROM reports r
         WHERE r.status = 'return_arranged'
           AND r.updated_at < DATE_SUB(NOW(), INTERVAL 2 DAY)`
      );
      for (const r of rows) {
        await notify(r.reporter_id, {
          title: 'Recovery reminder',
          body: `Please confirm handover for ${r.public_id} (${r.title}) if the item was returned.`,
          type: 'recovery',
          link: `/items/${r.public_id}`,
          email: true
        });
      }
    } catch (err) {
      console.warn('recovery reminder job failed', err.message);
    }
  });
}

module.exports = { startJobs };
