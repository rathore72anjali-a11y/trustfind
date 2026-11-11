const app = require('./app');
const config = require('./config');
const { pool } = require('./db');
const { startJobs } = require('./jobs/scheduler');

async function main() {
  await pool.query('SELECT 1');
  startJobs();
  app.listen(config.port, () => {
    console.log(`TrustFind API listening on http://localhost:${config.port}`);
    console.log(`Storage driver: ${config.ibmConfigured && config.storageDriver === 'ibm' ? 'ibm' : 'local'}`);
    console.log(`Email: ${config.smtpConfigured ? 'SMTP' : 'console fallback'}`);
  });
}

main().catch((err) => {
  console.error('Failed to start API. Is MySQL running and .env correct?', err.message);
  process.exit(1);
});
