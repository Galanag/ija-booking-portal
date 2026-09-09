-- ============================================================
-- Migration 002: Booking System Upgrade (Phase 1)
-- Adds user accounts linkage, server-side cart, and promo codes.
-- Idempotent (uses IF NOT EXISTS where supported).
-- Run: mysql -u <user> -p ija_booking < migrations/002_booking_upgrade.sql
-- ============================================================

USE ija_booking;

-- ------------------------------------------------------------
-- 1. Link bookings to user accounts (optional FK, null for guests)
-- ------------------------------------------------------------
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS user_id INT NULL AFTER id,
  ADD COLUMN IF NOT EXISTS promo_code_id INT NULL AFTER user_id;

CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_promo_code ON bookings (promo_code_id);

-- ------------------------------------------------------------
-- 2. Server-side cart (one cart per user; item type store)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS carts (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_carts_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cart_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  cart_id INT NOT NULL,
  product_type ENUM('room','activity','package','addon','entrance') NOT NULL,
  product_id VARCHAR(32) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  product_name VARCHAR(200) NULL,
  date_from DATE NULL,
  date_to DATE NULL,
  guest_names JSON NULL,
  meta JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_cart_items_cart (cart_id),
  KEY idx_cart_items_product (product_type, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------
-- 3. Promo codes
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS promo_codes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(50) NOT NULL UNIQUE,
  type ENUM('percent','amount') NOT NULL DEFAULT 'percent',
  value DECIMAL(10,2) NOT NULL,
  min_cart_total DECIMAL(10,2) NULL DEFAULT NULL,
  max_uses INT NULL DEFAULT NULL,
  times_used INT NOT NULL DEFAULT 0,
  valid_from DATE NULL,
  valid_to DATE NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_promo_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed a sample promo code for testing (optional).
-- INSERT INTO promo_codes (code, type, value, min_cart_total, max_uses, valid_from, valid_to, active)
-- SELECT 'WELCOME10', 'percent', 10, 0, 100, NULL, NULL, 1
-- WHERE NOT EXISTS (SELECT 1 FROM promo_codes WHERE code = 'WELCOME10');