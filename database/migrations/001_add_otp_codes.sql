-- Migration 001: one-time codes (OTP)
--
-- Apply to an existing TrustFind database that was created before OTP support,
-- instead of re-running schema.sql (which drops all tables).
--
--   mysql -u trustfind -p trustfind < database/migrations/001_add_otp_codes.sql
--
-- Fresh installs get this table from schema.sql and do not need this file.

USE trustfind;

CREATE TABLE IF NOT EXISTS otp_codes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  channel ENUM('email', 'phone') NOT NULL DEFAULT 'email',
  destination VARCHAR(190) NOT NULL,
  code_hash CHAR(64) NOT NULL,
  purpose VARCHAR(40) NOT NULL DEFAULT 'claim_verification',
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_user_purpose (user_id, purpose),
  INDEX idx_otp_expiry (expires_at),
  CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;