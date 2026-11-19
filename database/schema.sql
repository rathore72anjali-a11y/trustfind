CREATE DATABASE IF NOT EXISTS trustfind
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE trustfind;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS fraud_flags;
DROP TABLE IF EXISTS duplicate_flags;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS contact_threads;
DROP TABLE IF EXISTS qr_scans;
DROP TABLE IF EXISTS qr_registrations;
DROP TABLE IF EXISTS recovery_records;
DROP TABLE IF EXISTS status_history;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS notification_preferences;
DROP TABLE IF EXISTS claim_evidence;
DROP TABLE IF EXISTS claims;
DROP TABLE IF EXISTS potential_matches;
DROP TABLE IF EXISTS item_images;
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS org_memberships;
DROP TABLE IF EXISTS organizations;
DROP TABLE IF EXISTS otp_codes;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS email_verification_tokens;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) NOT NULL UNIQUE,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(32) NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('user', 'moderator', 'admin') NOT NULL DEFAULT 'user',
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  locale VARCHAR(8) NOT NULL DEFAULT 'en',
  avatar_key VARCHAR(255) NULL,
  privacy_hide_email TINYINT(1) NOT NULL DEFAULT 1,
  privacy_hide_phone TINYINT(1) NOT NULL DEFAULT 1,
  data_retention_days INT UNSIGNED NULL,
  last_login_at DATETIME NULL,
  -- Tokens carry a `ver` claim; logout increments this counter so every token
  -- issued earlier stops matching. A counter avoids the same-second precision
  -- failure of comparing issue/logout timestamps.
  token_version INT UNSIGNED NOT NULL DEFAULT 0,
  failed_login_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  last_login_ip VARCHAR(64) NULL,
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_active (is_active)
) ENGINE=InnoDB;

CREATE TABLE organizations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  org_type ENUM('college', 'office', 'hostel', 'library', 'event', 'other') NOT NULL DEFAULT 'other',
  description TEXT NULL,
  city VARCHAR(80) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_org_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE org_memberships (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  org_role ENUM('member', 'org_admin') NOT NULL DEFAULT 'member',
  status ENUM('pending', 'active', 'revoked') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_org_user (organization_id, user_id),
  CONSTRAINT fk_mem_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_mem_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE email_verification_tokens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_evt_token (token_hash),
  CONSTRAINT fk_evt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE password_reset_tokens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_prt_token (token_hash),
  CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- One-time codes. Proves control of an inbox or phone number; never treated as
-- proof of ownership of an item.
CREATE TABLE otp_codes (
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

CREATE TABLE reports (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id VARCHAR(32) NOT NULL UNIQUE,
  reporter_id INT UNSIGNED NOT NULL,
  organization_id INT UNSIGNED NULL,
  report_type ENUM('lost', 'found') NOT NULL,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(64) NOT NULL,
  description TEXT NOT NULL,
  color VARCHAR(48) NULL,
  distinguishing_features TEXT NULL,
  private_verification_notes TEXT NULL,
  incident_date DATE NOT NULL,
  location_name VARCHAR(160) NOT NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  location_is_approximate TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM(
    'reported',
    'potential_match',
    'claim_submitted',
    'under_review',
    'return_arranged',
    'recovered',
    'closed'
  ) NOT NULL DEFAULT 'reported',
  recovery_status ENUM('open', 'in_progress', 'recovered', 'closed_unresolved') NOT NULL DEFAULT 'open',
  closed_at DATETIME NULL,
  embedding_ready TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_reports_type_status (report_type, status),
  INDEX idx_reports_category (category),
  INDEX idx_reports_date (incident_date),
  INDEX idx_reports_org (organization_id),
  INDEX idx_reports_location (latitude, longitude),
  FULLTEXT INDEX ft_reports_text (title, description, distinguishing_features),
  CONSTRAINT fk_rep_user FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rep_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE item_images (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  report_id INT UNSIGNED NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  original_name VARCHAR(190) NULL,
  mime_type VARCHAR(80) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_images_report (report_id),
  CONSTRAINT fk_img_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE potential_matches (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lost_report_id INT UNSIGNED NOT NULL,
  found_report_id INT UNSIGNED NOT NULL,
  image_score DECIMAL(6, 4) NOT NULL DEFAULT 0,
  category_score DECIMAL(6, 4) NOT NULL DEFAULT 0,
  text_score DECIMAL(6, 4) NOT NULL DEFAULT 0,
  color_score DECIMAL(6, 4) NOT NULL DEFAULT 0,
  location_score DECIMAL(6, 4) NOT NULL DEFAULT 0,
  date_score DECIMAL(6, 4) NOT NULL DEFAULT 0,
  combined_score DECIMAL(6, 4) NOT NULL,
  explanation TEXT NULL,
  status ENUM('suggested', 'accepted', 'rejected') NOT NULL DEFAULT 'suggested',
  decided_by INT UNSIGNED NULL,
  decided_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_match_pair (lost_report_id, found_report_id),
  INDEX idx_match_score (combined_score),
  CONSTRAINT fk_pm_lost FOREIGN KEY (lost_report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_pm_found FOREIGN KEY (found_report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_pm_user FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE claims (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) NOT NULL UNIQUE,
  report_id INT UNSIGNED NOT NULL,
  claimant_id INT UNSIGNED NOT NULL,
  match_id INT UNSIGNED NULL,
  distinguishing_answers TEXT NOT NULL,
  additional_details TEXT NULL,
  status ENUM('submitted', 'needs_info', 'approved', 'rejected', 'disputed', 'withdrawn') NOT NULL DEFAULT 'submitted',
  reviewer_id INT UNSIGNED NULL,
  reviewer_notes TEXT NULL,
  otp_email_verified TINYINT(1) NOT NULL DEFAULT 0,
  decision_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_claims_status (status),
  CONSTRAINT fk_claim_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_user FOREIGN KEY (claimant_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_match FOREIGN KEY (match_id) REFERENCES potential_matches(id) ON DELETE SET NULL,
  CONSTRAINT fk_claim_reviewer FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE claim_evidence (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  claim_id INT UNSIGNED NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  original_name VARCHAR(190) NULL,
  mime_type VARCHAR(80) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ce_claim FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  type VARCHAR(48) NOT NULL,
  link VARCHAR(255) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  email_sent TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user_read (user_id, is_read),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notification_preferences (
  user_id INT UNSIGNED PRIMARY KEY,
  in_app TINYINT(1) NOT NULL DEFAULT 1,
  email_matches TINYINT(1) NOT NULL DEFAULT 1,
  email_claims TINYINT(1) NOT NULL DEFAULT 1,
  email_recovery TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_np_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE status_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  report_id INT UNSIGNED NOT NULL,
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NOT NULL,
  actor_id INT UNSIGNED NULL,
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_hist_report (report_id),
  CONSTRAINT fk_hist_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_hist_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE recovery_records (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) NOT NULL UNIQUE,
  report_id INT UNSIGNED NOT NULL,
  claim_id INT UNSIGNED NULL,
  lost_user_id INT UNSIGNED NOT NULL,
  found_user_id INT UNSIGNED NOT NULL,
  lost_confirmed TINYINT(1) NOT NULL DEFAULT 0,
  found_confirmed TINYINT(1) NOT NULL DEFAULT 0,
  moderator_id INT UNSIGNED NULL,
  handover_notes TEXT NULL,
  confirmed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_recovery_report (report_id),
  CONSTRAINT fk_rec_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_claim FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE SET NULL,
  CONSTRAINT fk_rec_lost FOREIGN KEY (lost_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_found FOREIGN KEY (found_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_mod FOREIGN KEY (moderator_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE qr_registrations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id CHAR(36) NOT NULL UNIQUE,
  owner_id INT UNSIGNED NOT NULL,
  organization_id INT UNSIGNED NULL,
  item_name VARCHAR(160) NOT NULL,
  item_notes VARCHAR(255) NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  token_hint CHAR(8) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  replaced_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  disabled_at DATETIME NULL,
  CONSTRAINT fk_qr_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_qr_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE qr_scans (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  qr_id INT UNSIGNED NOT NULL,
  scanned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note VARCHAR(255) NULL,
  CONSTRAINT fk_qrs_qr FOREIGN KEY (qr_id) REFERENCES qr_registrations(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE contact_threads (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  report_id INT UNSIGNED NOT NULL,
  requester_id INT UNSIGNED NOT NULL,
  owner_id INT UNSIGNED NOT NULL,
  status ENUM('open', 'closed') NOT NULL DEFAULT 'open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_thread (report_id, requester_id),
  CONSTRAINT fk_ct_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_ct_req FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ct_own FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  thread_id INT UNSIGNED NOT NULL,
  sender_id INT UNSIGNED NOT NULL,
  body TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_msg_thread (thread_id),
  CONSTRAINT fk_msg_thread FOREIGN KEY (thread_id) REFERENCES contact_threads(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE duplicate_flags (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  report_id INT UNSIGNED NOT NULL,
  other_report_id INT UNSIGNED NOT NULL,
  score DECIMAL(6, 4) NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('open', 'dismissed', 'confirmed') NOT NULL DEFAULT 'open',
  reviewed_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_dup (report_id, other_report_id),
  CONSTRAINT fk_dup_a FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_dup_b FOREIGN KEY (other_report_id) REFERENCES reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_dup_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE fraud_flags (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  claim_id INT UNSIGNED NULL,
  flag_type VARCHAR(64) NOT NULL,
  severity ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
  details TEXT NOT NULL,
  status ENUM('open', 'reviewed', 'cleared') NOT NULL DEFAULT 'open',
  reviewed_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ff_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_ff_claim FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE SET NULL,
  CONSTRAINT fk_ff_rev FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_id INT UNSIGNED NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(48) NOT NULL,
  entity_id VARCHAR(48) NULL,
  ip_address VARCHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  metadata JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_actor (actor_id),
  INDEX idx_audit_action (action),
  INDEX idx_audit_created (created_at),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE watchlists (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  report_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_watch_user_report (user_id, report_id),
  CONSTRAINT fk_watch_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_watch_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE saved_searches (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  query_string VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_saved_searches_user (user_id),
  CONSTRAINT fk_saved_searches_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
