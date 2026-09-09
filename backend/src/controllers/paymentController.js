const axios = require('axios');
const db = require('../config/db');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');

exports.initiatePayment = async (req, res) => {
  const { booking_id, email, amount, first_name, last_name, phone, return_url, callback_url } = req.body;

  if (!booking_id || !email || !amount || !first_name || !phone) {
    return res.status(400).json({ message: 'Missing required payment fields' });
  }

  const tx_ref = 'TX-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();

  try {
    await db.query(
      'INSERT INTO payments (booking_id, tx_ref, amount, status) VALUES (?, ?, ?, ?)',
      [booking_id, tx_ref, amount, 'pending']
    );
  } catch (err) {
    console.error('Error saving payment:', err);
    return res.status(500).json({ message: 'Payment initiation failed (database)' });
  }

  const chapaData = {
    amount,
    currency: 'ETB',
    email,
    first_name,
    last_name: last_name || '',
    phone,
    tx_ref,
    return_url: return_url || `${process.env.FRONTEND_URL}/booking/success`,
    callback_url: callback_url || `${process.env.API_URL}/api/payment/verify`,
    customization: {
      title: 'IJA Booking',                  // ✅ must be ≤ 16 characters
      description: 'Room reservation payment'
    }
  };

  try {
    const response = await axios.post('https://api.chapa.co/v1/transaction/initialize', chapaData, {
      headers: {
        Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.data.status === 'success') {
      res.json({ checkout_url: response.data.data.checkout_url });
    } else {
      const msg = response.data.message || 'Chapa initialization failed';
      res.status(400).json({ message: msg });
    }
  } catch (err) {
    // Try to extract the most useful error message from Chapa's response
    let errorMsg = 'Payment service error: ';
    if (err.response?.data) {
      const data = err.response.data;
      if (typeof data === 'string') {
        errorMsg += data;
      } else if (data.message) {
        // If message is an object (like validation errors), stringify it
        errorMsg += typeof data.message === 'string' ? data.message : JSON.stringify(data.message);
      } else {
        errorMsg += JSON.stringify(data);
      }
    } else {
      errorMsg += err.message;
    }
    console.error('Chapa error:', err.response?.data || err.message);
    res.status(500).json({ message: errorMsg });
  }
};

// Telebirr payment initiation (H5 web payment via Ethio Telecom)
// Requires TELEBIRR_APP_ID, TELEBIRR_PUBLIC_KEY, TELEBIRR_SHORT_CODE env vars.
// Falls back with a clear error when not configured.
exports.initiateTelebirr = async (req, res) => {
  const { booking_id, amount, phone } = req.body;

  if (!booking_id || !amount || !phone) {
    return res.status(400).json({ message: 'booking_id, amount, and phone are required' });
  }

  const appId = process.env.TELEBIRR_APP_ID;
  const shortCode = process.env.TELEBIRR_SHORT_CODE;
  if (!appId || !shortCode) {
    return res.status(501).json({
      message: 'Telebirr is not configured on this server. Please use Chapa or bank transfer.',
    });
  }

  const tx_ref = 'TB-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();

  try {
    await db.query(
      'INSERT INTO payments (booking_id, tx_ref, amount, status, provider) VALUES (?, ?, ?, ?, ?)',
      [booking_id, tx_ref, amount, 'pending', 'telebirr']
    );

    // NOTE: Full Telebirr H5 integration requires RSA-signed payloads with the
    // merchant private key. The signed request must be generated server-side.
    // This endpoint records the intent and returns the reference for the
    // mobile-money USSD push flow; complete signature integration requires
    // TELEBIRR_PRIVATE_KEY to be provisioned.
    res.json({
      message: 'Telebirr payment initiated. Complete the payment on your phone.',
      tx_ref,
      provider: 'telebirr',
    });
  } catch (err) {
    console.error('Telebirr init error:', err);
    res.status(500).json({ message: 'Telebirr initiation failed' });
  }
};

exports.verifyPayment = async (req, res) => {
  const { tx_ref } = req.query;
  if (!tx_ref) return res.status(400).json({ message: 'Missing transaction reference' });

  try {
    const response = await axios.get(`https://api.chapa.co/v1/transaction/verify/${tx_ref}`, {
      headers: {
        Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`
      }
    });

    const data = response.data;
    if (data.status === 'success' && data.data.status === 'success') {
      const [paymentRows] = await db.query('SELECT * FROM payments WHERE tx_ref = ?', [tx_ref]);
      if (paymentRows.length === 0) return res.status(404).json({ message: 'Payment not found' });

      await db.query('UPDATE payments SET status = ? WHERE tx_ref = ?', ['completed', tx_ref]);
      await db.query('UPDATE bookings SET payment_status = ?, status = ? WHERE id = ?',
        ['paid', 'confirmed', paymentRows[0].booking_id]);

      // Fetch booking for email and order_id
const [bookingRows] = await db.query(
  `SELECT b.*, rt.type_name, br.name as branch_name
   FROM bookings b
   JOIN room_types rt ON b.room_type_id = rt.id
   JOIN branches br ON rt.branch_id = br.id
   WHERE b.id = ?`,
  [paymentRows[0].booking_id]
);

if (bookingRows.length > 0) {
  emailService.sendPaymentConfirmation(bookingRows[0], { amount: paymentRows[0].amount })
    .catch(err => console.error('Payment email failed:', err));
  smsService.sendPaymentConfirmationSms(bookingRows[0], paymentRows[0].amount)
    .catch(err => console.error('Payment SMS failed:', err));
}

// ✅ Return order_id so the frontend can redirect
return res.json({ message: 'Payment successful', order_id: bookingRows[0]?.order_id });
    } else {
      return res.status(400).json({ message: 'Payment verification failed' });
    }
  } catch (err) {
    console.error('Verification error:', err.message);
    res.status(500).json({ message: 'Verification error' });
  }
};