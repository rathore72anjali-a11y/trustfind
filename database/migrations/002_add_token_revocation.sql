-- Migration 002: token revocation support
--
-- Adds users.token_version. Every JWT carries a `ver` claim copied from this
-- counter, and logging out increments it, so any token issued earlier stops
-- matching and is rejected. A counter is used instead of a logout timestamp
-- because a same-second issue/logout pair would otherwise leave a dead token
-- looking valid.
--
--   mysql -u trustfind -p trustfind < database/migrations/002_add_token_revocation.sql
--
-- Run this once. MySQL has no ADD COLUMN IF NOT EXISTS, so a second run fails
-- with "Duplicate column name"; that error just means it is already applied.
--
-- Fresh installs get this column from schema.sql and do not need this file.

USE trustfind;

ALTER TABLE users
  ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER last_login_at;