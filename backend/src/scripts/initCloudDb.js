const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config');

// TiDB Cloud rejects CREATE DATABASE/USE and FULLTEXT indexes, neither of which
// the app relies on. Everything else in the schema is MySQL-compatible.
function sanitize(sql) {
  return sql
    .replace(/^\s*CREATE DATABASE[\s\S]*?;/im, '')
    .replace(/^\s*USE\s+`?\w+`?\s*;/im, '')
    .replace(/^\s*FULLTEXT INDEX[^\n]*\n/gim, '');
}

async function run() {
  const schema = sanitize(
    fs.readFileSync(path.join(__dirname, '../../../database/schema.sql'), 'utf8')
  );
  const seed = fs.readFileSync(path.join(__dirname, '../../../database/seed.sql'), 'utf8');
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    ssl: config.db.ssl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    multipleStatements: true
  });
  await conn.query(schema);
  await conn.query(seed);
  await conn.end();
  console.log('Schema and organization seed applied to the hosted database.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
