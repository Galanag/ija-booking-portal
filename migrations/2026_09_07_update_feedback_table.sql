-- Migration: Update feedback table to match the new professional feedback form
-- Run this migration to add all required columns for the enhanced feedback system

USE ija_booking;

-- Add new columns for the professional feedback form
-- Note: MySQL does not support ADD COLUMN IF NOT EXISTS. The columns below
-- must not already exist. If re-running, drop the columns first or use a
-- migration tool that checks information_schema.
ALTER TABLE feedback
  ADD COLUMN destination_resort VARCHAR(100) DEFAULT NULL AFTER booking_order_id,
  ADD COLUMN customer_name VARCHAR(150) DEFAULT NULL,
  ADD COLUMN customer_email VARCHAR(150) DEFAULT NULL,
  ADD COLUMN visit_date DATE DEFAULT NULL,
  ADD COLUMN overall_satisfaction TINYINT DEFAULT NULL,
  ADD COLUMN rating_accommodation TINYINT DEFAULT NULL,
  ADD COLUMN rating_food TINYINT DEFAULT NULL,
  ADD COLUMN rating_staff TINYINT DEFAULT NULL,
  ADD COLUMN rating_cleanliness TINYINT DEFAULT NULL,
  ADD COLUMN rating_facilities TINYINT DEFAULT NULL,
  ADD COLUMN rating_value TINYINT DEFAULT NULL,
  ADD COLUMN liked_most TEXT DEFAULT NULL,
  ADD COLUMN improve_suggestion TEXT DEFAULT NULL,
  ADD COLUMN recommend ENUM('yes','no','maybe') DEFAULT NULL,
  ADD COLUMN visit_again ENUM('yes','no','maybe') DEFAULT NULL,
  ADD COLUMN hear_about VARCHAR(50) DEFAULT NULL,
  ADD COLUMN coming_from ENUM('ethiopia','other_country') DEFAULT NULL,
  ADD COLUMN region_city VARCHAR(100) DEFAULT NULL,
  ADD COLUMN country VARCHAR(100) DEFAULT NULL,
  ADD COLUMN additional_comment TEXT DEFAULT NULL,
  ADD COLUMN contact_name VARCHAR(150) DEFAULT NULL,
  ADD COLUMN contact_phone VARCHAR(20) DEFAULT NULL,
  ADD COLUMN contact_email VARCHAR(150) DEFAULT NULL,
  ADD COLUMN contact_name_final VARCHAR(150) DEFAULT NULL AFTER contact_email,
  ADD COLUMN contact_phone_final VARCHAR(20) DEFAULT NULL,
  ADD COLUMN contact_email_final VARCHAR(150) DEFAULT NULL;

-- If the above ADD COLUMN IF NOT EXISTS syntax causes issues, use the individual ALTER statements below:
-- ALTER TABLE feedback ADD COLUMN destination_resort VARCHAR(100) DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN visit_date DATE DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN overall_satisfaction TINYINT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN rating_accommodation TINYINT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN rating_food TINYINT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN rating_staff TINYINT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN rating_cleanliness TINYINT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN rating_facilities TINYINT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN rating_value TINYINT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN liked_most TEXT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN improve_suggestion TEXT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN recommend ENUM('yes','no','maybe') DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN visit_again ENUM('yes','no','maybe') DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN hear_about VARCHAR(50) DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN coming_from ENUM('ethiopia','other_country') DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN region_city VARCHAR(100) DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN country VARCHAR(100) DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN additional_comment TEXT DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN contact_name VARCHAR(150) DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN contact_phone VARCHAR(20) DEFAULT NULL;
-- ALTER TABLE feedback ADD COLUMN contact_email VARCHAR(150) DEFAULT NULL;

-- Drop foreign key constraint if exists (the old FK references bookings which may not be required for all feedback)
-- ALTER TABLE feedback DROP FOREIGN KEY feedback_ibfk_1;

-- Make booking_order_id nullable for non-guest feedback submissions
ALTER TABLE feedback MODIFY COLUMN booking_order_id VARCHAR(64) DEFAULT NULL;

-- Update indexes
CREATE INDEX IF NOT EXISTS idx_feedback_destination ON feedback (destination_resort);
CREATE INDEX IF NOT EXISTS idx_feedback_coming_from ON feedback (coming_from);
CREATE INDEX IF NOT EXISTS idx_feedback_region_city ON feedback (region_city);
CREATE INDEX IF NOT EXISTS idx_feedback_country ON feedback (country);
