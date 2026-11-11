const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('../config');
const config = require('../config');

async function run() {
  const schema = fs.readFileSync(path.join(__dirname, '../../../database/schema.sql'), 'utf8');
  const seed = fs.readFileSync(path.join(__dirname, '../../../database/seed.sql'), 'utf8');
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true
  });
  await conn.query(schema);
  await conn.query(seed);
  await conn.end();
  console.log('Schema and organization seed applied.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
