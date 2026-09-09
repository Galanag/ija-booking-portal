const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const db = require('../config/db');

exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) return res.status(400).json({ message: 'User not found' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(400).json({ message: 'Invalid credentials' });

    // If 2FA is enabled, require a valid TOTP token
    if (user.two_factor_enabled === 1 || user.two_factor_enabled === true) {
      const { two_factor_code } = req.body;
      if (!two_factor_code) {
        return res.status(400).json({
          message: 'Two-factor code required',
          two_factor_required: true,
        });
      }
      const verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: String(two_factor_code).replace(/\s/g, ''),
        window: 1,
      });
      if (!verified) {
        return res.status(400).json({ message: 'Invalid two-factor code' });
      }
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, branch_id: user.branch_id },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );
    res.json({ token, user: { id: user.id, name: user.full_name, role: user.role, branch_id: user.branch_id, two_factor_enabled: !!user.two_factor_enabled } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- 2FA Setup ----------

// Admin: generate a new TOTP secret & QR code
exports.setup2FA = async (req, res) => {
  const userId = req.user.id;
  try {
    const secret = speakeasy.generateSecret({ name: 'IJA Booking Admin' });
    await db.query(
      'UPDATE users SET two_factor_secret = ?, two_factor_enabled = 0 WHERE id = ?',
      [secret.base32, userId]
    );

    // Generate QR code as a data URL for the mobile authenticator app
    const otpauthUrl = secret.otpauth_url;
    const qrDataUrl = await qrcode.toDataURL(otpauthUrl);

    res.json({ secret: secret.base32, qr_code: qrDataUrl });
  } catch (err) {
    console.error('2FA setup error:', err);
    res.status(500).json({ message: 'Failed to set up two-factor authentication' });
  }
};

// Admin: verify and activate 2FA
exports.verify2FA = async (req, res) => {
  const userId = req.user.id;
  const { code } = req.body;

  if (!code) return res.status(400).json({ message: 'Verification code is required' });

  try {
    const [rows] = await db.query('SELECT two_factor_secret FROM users WHERE id = ?', [userId]);
    if (rows.length === 0 || !rows[0].two_factor_secret) {
      return res.status(400).json({ message: '2FA not set up. Generate a secret first.' });
    }

    const verified = speakeasy.totp.verify({
      secret: rows[0].two_factor_secret,
      encoding: 'base32',
      token: String(code).replace(/\s/g, ''),
      window: 1,
    });

    if (!verified) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    await db.query('UPDATE users SET two_factor_enabled = 1 WHERE id = ?', [userId]);
    res.json({ message: 'Two-factor authentication enabled', two_factor_enabled: true });
  } catch (err) {
    console.error('2FA verify error:', err);
    res.status(500).json({ message: 'Failed to enable two-factor authentication' });
  }
};

// Admin: disable 2FA
exports.disable2FA = async (req, res) => {
  const userId = req.user.id;
  try {
    await db.query('UPDATE users SET two_factor_enabled = 0, two_factor_secret = NULL WHERE id = ?', [userId]);
    res.json({ message: 'Two-factor authentication disabled', two_factor_enabled: false });
  } catch (err) {
    console.error('2FA disable error:', err);
    res.status(500).json({ message: 'Failed to disable two-factor authentication' });
  }
};

// Admin: get 2FA status
exports.get2FAStatus = async (req, res) => {
  const userId = req.user.id;
  try {
    const [rows] = await db.query('SELECT two_factor_enabled FROM users WHERE id = ?', [userId]);
    res.json({ two_factor_enabled: !!(rows.length && rows[0].two_factor_enabled) });
  } catch (err) {
    console.error('2FA status error:', err);
    res.status(500).json({ message: 'Failed to fetch 2FA status' });
  }
};