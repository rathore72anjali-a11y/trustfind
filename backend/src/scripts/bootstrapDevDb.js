/**
 * Local development database bootstrap.
 *
 * Creates the TrustFind database and application user, then applies
 * database/schema.sql and database/seed.sql.
 *
 * This is a convenience for machines that have a MySQL server but no Docker
 * (see docs/LOCAL_MYSQL.md). It connects with an ADMIN account, which is
 * separate from the limited account the API uses at runtime.
 *
 * Usage:
 *   DB_ADMIN_USER=root DB_ADMIN_PASSWORD= DB_HOST=127.0.0.1 DB_PORT=3307 \
 *     node src/scripts/bootstrapDevDb.js
 *
 * Admin credentials come from DB_ADMIN_USER / DB_ADMIN_PASSWORD and are only
 * used here. The runtime credentials (DB_USER / DB_PASSWORD) are what the app
 * uses and are created by this script.
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config');

const ROOT = path.join(__dirname, '..', '..', '..');

async function run() {
  const adminUser = process.env.DB_ADMIN_USER || 'root';
  const adminPassword = process.env.DB_ADMIN_PASSWORD || '';
  const dbName = config.db.database;
  const appUser = config.db.user;
  const appPassword = config.db.password;

  // Identifiers cannot be parameterised in MySQL, so validate them strictly.
  const ident = /^[A-Za-z0-9_]{1,64}$/;
  if (!ident.test(dbName) || !ident.test(appUser)) {
    throw new Error('DB_NAME and DB_USER must be simple identifiers (letters, digits, underscore).');
  }

  console.log(`Connecting as ${adminUser}@${config.db.host}:${config.db.port} ...`);
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: adminUser,
    password: adminPassword,
    multipleStatements: true
  });

  console.log(`Creating database ${dbName} and user ${appUser} ...`);
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` ` +
      'CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
  );
  // The app connects over TCP from localhost during development.
  await conn.query(`CREATE USER IF NOT EXISTS ?@'localhost' IDENTIFIED BY ?`, [appUser, appPassword]);
  await conn.query(`CREATE USER IF NOT EXISTS ?@'127.0.0.1' IDENTIFIED BY ?`, [appUser, appPassword]);
  await conn.query(`GRANT ALL PRIVILEGES ON \`${dbName}\`.* TO ?@'localhost'`, [appUser]);
  await conn.query(`GRANT ALL PRIVILEGES ON \`${dbName}\`.* TO ?@'127.0.0.1'`, [appUser]);
  await conn.query('FLUSH PRIVILEGES');

  const schema = fs.readFileSync(path.join(ROOT, 'database', 'schema.sql'), 'utf8');
  const seed = fs.readFileSync(path.join(ROOT, 'database', 'seed.sql'), 'utf8');

  console.log('Applying schema.sql (this drops and recreates TrustFind tables) ...');
  await conn.query(schema);
  console.log('Applying seed.sql ...');
  await conn.query(seed);

  await conn.end();
  console.log('Done. Database, app user, schema and seed are ready.');
  console.log('Next: npm run seed   (creates demo users, reports and QR codes)');
}

run().catch((err) => {
  console.error('Bootstrap failed:', err.message);
  process.exit(1);
});