const db = require('../config/db');

exports.submitFeedback = async (req, res) => {
  const { booking_order_id, customer_name, customer_email, rating, comment } = req.body;
  if (!booking_order_id || !customer_name || !customer_email || !rating) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    // Optional: verify that the booking exists
    const [booking] = await db.query('SELECT id FROM bookings WHERE order_id = ?', [booking_order_id]);
    if (booking.length === 0) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    await db.query(
      'INSERT INTO feedback (booking_order_id, customer_name, customer_email, rating, comment) VALUES (?, ?, ?, ?, ?)',
      [booking_order_id, customer_name, customer_email, rating, comment || null]
    );
    res.status(201).json({ message: 'Thank you for your feedback!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error submitting feedback' });
  }
};

// Admin: get all feedback
exports.getAllFeedback = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT f.*, b.status as booking_status, rt.type_name, br.name as branch_name
       FROM feedback f
       LEFT JOIN bookings b ON f.booking_order_id = b.order_id
       LEFT JOIN room_types rt ON b.room_type_id = rt.id
       LEFT JOIN branches br ON rt.branch_id = br.id
       ORDER BY f.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching feedback' });
  }
};

// Admin: approve/delete feedback
exports.approveFeedback = async (req, res) => {
  const { id } = req.params;
  await db.query('UPDATE feedback SET is_approved = 1 WHERE id = ?', [id]);
  res.json({ message: 'Feedback approved' });
};

exports.deleteFeedback = async (req, res) => {
  const { id } = req.params;
  await db.query('DELETE FROM feedback WHERE id = ?', [id]);
  res.json({ message: 'Feedback deleted' });
};

exports.getPublicFeedback = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM feedback WHERE is_approved = 1 ORDER BY created_at DESC LIMIT 10'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching feedback' });
  }
};