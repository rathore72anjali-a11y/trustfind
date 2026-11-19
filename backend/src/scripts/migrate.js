/**
 * Idempotent schema upgrades.
 *
 * schema.sql is the source of truth for fresh installs; this script brings an
 * existing database (local or hosted) up to the same shape without failing on
 * columns that are already present.
 *
 *   npm run migrate
 */
const { pool, query } = require('../db');

async function hasColumn(table, column) {
  const rows = await query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
    [table, column]
  );
  return rows.length > 0;
}

async function addColumn(table, column, definition) {
  if (await hasColumn(table, column)) {
    console.log(`= ${table}.${column} already present`);
    return;
  }
  await query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  console.log(`+ added ${table}.${column}`);
}

async function main() {
  await addColumn('users', 'failed_login_attempts', 'INT UNSIGNED NOT NULL DEFAULT 0 AFTER token_version');
  await addColumn('users', 'locked_until', 'DATETIME NULL AFTER failed_login_attempts');
  await addColumn('users', 'last_login_ip', 'VARCHAR(64) NULL AFTER locked_until');
  await addColumn('users', 'two_factor_enabled', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER last_login_ip');

  await query(
    `CREATE TABLE IF NOT EXISTS watchlists (
       id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
       user_id INT UNSIGNED NOT NULL,
       report_id INT UNSIGNED NOT NULL,
       created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
       UNIQUE KEY uq_watch_user_report (user_id, report_id),
       CONSTRAINT fk_watch_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
       CONSTRAINT fk_watch_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
     ) ENGINE=InnoDB`
  );
  console.log('= watchlists ready');

  await query(
    `CREATE TABLE IF NOT EXISTS saved_searches (
       id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
       user_id INT UNSIGNED NOT NULL,
       name VARCHAR(120) NOT NULL,
       query_string VARCHAR(500) NOT NULL,
       created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
       INDEX idx_saved_searches_user (user_id),
       CONSTRAINT fk_saved_searches_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
     ) ENGINE=InnoDB`
  );
  console.log('= saved_searches ready');

  console.log('Migration complete.');
}

main()
  .catch((err) => {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
