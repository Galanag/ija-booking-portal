-- ============================================================
-- IJA Booking System – Performance & Security Migrations
-- Run: mysql -u root -p ija_booking < migrations/2026_08_21_indexes.sql
-- Note: For MySQL 5.7+, run the column additions individually if
--       the columns already exist (they will error harmlessly).
-- ============================================================

-- 1. Missing indexes on frequently-queried columns
CREATE INDEX idx_bookings_check_in ON bookings (check_in);
CREATE INDEX idx_bookings_check_out ON bookings (check_out);
CREATE INDEX idx_bookings_created_at ON bookings (created_at);
CREATE INDEX idx_bookings_customer_email ON bookings (customer_email);
CREATE INDEX idx_bookings_status ON bookings (status);
CREATE INDEX idx_bookings_payment_status ON bookings (payment_status);

CREATE INDEX idx_room_availability_date ON room_availability (date);

CREATE INDEX idx_food_orders_created_at ON food_orders (created_at);
CREATE INDEX idx_food_orders_status ON food_orders (status);

CREATE INDEX idx_feedback_rating ON feedback (rating);
CREATE INDEX idx_feedback_is_approved ON feedback (is_approved);

CREATE INDEX idx_chatbot_conversations_website ON chatbot_conversations (website_id, status);
CREATE INDEX idx_chatbot_messages_conversation ON chatbot_messages (conversation_id, created_at);

-- 2. Support columns for new features (2FA & loyalty)
-- NOTE: Run each ALTER separately. If a column already exists,
--       the ALTER will fail with "Duplicate column name".
ALTER TABLE users ADD COLUMN two_factor_secret VARCHAR(100) NULL AFTER password_hash;
ALTER TABLE users ADD COLUMN two_factor_enabled TINYINT(1) DEFAULT 0 AFTER two_factor_secret;
ALTER TABLE users ADD COLUMN loyalty_stays INT DEFAULT 0 AFTER branch_id;

-- 3. Loyalty tracking table
CREATE TABLE IF NOT EXISTS loyalty_members (
  id INT PRIMARY KEY AUTO_INCREMENT,
  customer_email VARCHAR(150) NOT NULL UNIQUE,
  customer_name VARCHAR(150) NOT NULL,
  stays_count INT DEFAULT 0,
  discount_percent INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 4. Audit logs index
CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at);
CREATE INDEX idx_audit_logs_user_id ON audit_logs (user_id);

-- 5. Payments index
CREATE INDEX idx_payments_booking_id ON payments (booking_id);
CREATE INDEX idx_payments_tx_ref ON payments (tx_ref);
CREATE INDEX idx_payments_status ON payments (status);