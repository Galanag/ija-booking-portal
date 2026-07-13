const axios = require('axios');
const db = require('../config/db');
const emailService = require('../services/emailService');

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
    return res.status(500).json({ message: 'Payment initiation failed' });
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
      title: 'IJA Resorts Booking',
      description: 'Payment for room reservation'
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
      res.status(400).json({ message: 'Chapa payment initialization failed' });
    }
  } catch (err) {
    console.error('Chapa error:', err.response?.data || err.message);
    res.status(500).json({ message: 'Payment service error' });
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

      // Update payment and booking status
      await db.query('UPDATE payments SET status = ? WHERE tx_ref = ?', ['completed', tx_ref]);
      await db.query('UPDATE bookings SET payment_status = ?, status = ? WHERE id = ?',
        ['paid', 'confirmed', paymentRows[0].booking_id]);

      // Fetch booking details for email
      const [bookingRows] = await db.query(
        `SELECT b.*, rt.type_name, br.name as branch_name
         FROM bookings b
         JOIN room_types rt ON b.room_type_id = rt.id
         JOIN branches br ON rt.branch_id = br.id
         WHERE b.id = ?`,
        [paymentRows[0].booking_id]
      );

      // Send payment confirmation email (asynchronously, don't block response)
      if (bookingRows.length > 0) {
        emailService.sendPaymentConfirmation(bookingRows[0], { amount: paymentRows[0].amount })
          .catch(err => console.error('Payment email failed:', err));
      }

      return res.json({ message: 'Payment successful' });
    } else {
      return res.status(400).json({ message: 'Payment verification failed' });
    }
  } catch (err) {
    console.error('Verification error:', err.message);
    res.status(500).json({ message: 'Verification error' });
  }
};