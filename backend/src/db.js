const mysql = require('mysql2/promise');
const config = require('./config');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  ssl: config.db.ssl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
  charset: 'utf8mb4',
  // DATE columns are calendar days, not instants. Returning them as JS Dates
  // makes mysql2 interpret them in the server's timezone, so a report filed on
  // 2026-10-20 in IST serialised as 2026-10-19T18:30Z and displayed a day early.
  // Keeping DATE as a plain "YYYY-MM-DD" string avoids that shift entirely.
  dateStrings: ['DATE']
});

async function query(sql, params) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, withTransaction };
