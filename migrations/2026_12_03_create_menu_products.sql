-- ============================================================
-- Migration: Create menu_products table
-- Replaces the static frontend/src/data/menu.json source of truth.
-- Idempotent (CREATE TABLE IF NOT EXISTS). Re-runnable.
-- Run: mysql -u <user> -p ija_booking < migrations/2026_12_03_create_menu_products.sql
-- ============================================================

USE ija_booking;

-- ------------------------------------------------------------
-- menu_products: single source of truth for the public /menu page
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS menu_products (
  id INT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(64) NOT NULL UNIQUE COMMENT 'PL-*, WABI-*, PWABE-* from Excel for traceability',
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(240) NOT NULL UNIQUE COMMENT 'derived from name + code',
  branch ENUM('langano','shabale') NOT NULL COMMENT 'resort branch',
  parent_category ENUM('Food','Beverage','Other') NOT NULL,
  category VARCHAR(120) NOT NULL COMMENT 'child category, -w suffix stripped',
  description TEXT NULL,
  price DECIMAL(10,2) NOT NULL COMMENT 'final selling price incl. VAT + service charge',
  base_price DECIMAL(10,2) NULL COMMENT 'optional pre-tax/service base price for reporting',
  uom VARCHAR(32) NOT NULL DEFAULT 'Pcs',
  image_url VARCHAR(500) NULL COMMENT 'uploaded image or external URL',
  emoji VARCHAR(10) NULL COMMENT 'fallback icon when no image',
  is_active TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'controls frontend visibility',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_by INT NULL COMMENT 'audit: admin user id who created',
  updated_by INT NULL COMMENT 'audit: admin user id who last updated',
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
  KEY idx_menu_products_branch (branch),
  KEY idx_menu_products_parent_category (parent_category),
  KEY idx_menu_products_category (category),
  KEY idx_menu_products_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
