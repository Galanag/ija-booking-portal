const db = require('../config/db');

// Public: submit feedback (new professional form)
exports.submitFeedback = async (req, res) => {
  const {
    booking_order_id,
    destination_resort,
    visit_date,
    overall_satisfaction,
    rating_accommodation,
    rating_food,
    rating_staff,
    rating_cleanliness,
    rating_facilities,
    rating_value,
    liked_most,
    improve_suggestion,
    recommend,
    visit_again,
    hear_about,
    coming_from,
    region_city,
    country,
    additional_comment,
    contact_name,
    contact_phone,
    contact_email
  } = req.body;

  // Basic required validation
  if (!destination_resort || !overall_satisfaction || !recommend) {
    return res.status(400).json({ message: 'Destination, overall satisfaction, and recommend are required' });
  }

  // Conditional validation
  if (coming_from === 'ethiopia' && !region_city) {
    return res.status(400).json({ message: 'Please specify your region/city' });
  }
  if (coming_from === 'other_country' && !country) {
    return res.status(400).json({ message: 'Please specify your country' });
  }

  try {
    await db.query(
      `INSERT INTO feedback (
        booking_order_id, customer_name, customer_email, rating, comment,
        destination_resort, visit_date, overall_satisfaction,
        rating_accommodation, rating_food, rating_staff, rating_cleanliness,
        rating_facilities, rating_value, liked_most, improve_suggestion,
        recommend, visit_again, hear_about, coming_from, region_city, country,
        additional_comment, contact_name, contact_phone, contact_email
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        booking_order_id || null,
        contact_name || 'Guest',
        contact_email || 'guest@ija-booking.com',
        overall_satisfaction || 0,
        liked_most || null,
        destination_resort,
        visit_date || null,
        overall_satisfaction,
        rating_accommodation || null,
        rating_food || null,
        rating_staff || null,
        rating_cleanliness || null,
        rating_facilities || null,
        rating_value || null,
        liked_most || null,
        improve_suggestion || null,
        recommend,
        visit_again || null,
        hear_about || null,
        coming_from,
        coming_from === 'ethiopia' ? region_city : null,
        coming_from === 'other_country' ? country : null,
        additional_comment || null,
        contact_name,
        contact_phone || null,
        contact_email || null
      ]
    );
    res.status(201).json({ message: 'Thank you for your feedback!' });
  } catch (err) {
    console.error('Error submitting feedback:', err);
    res.status(500).json({ message: 'Error submitting feedback' });
  }
};

// Public: get approved feedback (for home page testimonials)
exports.getPublicFeedback = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, destination_resort, overall_satisfaction, liked_most, contact_name, created_at FROM feedback WHERE is_approved = 1 ORDER BY created_at DESC LIMIT 10'
    );
    res.json(rows);
  } catch (err) {
    console.error('Error fetching public feedback:', err);
    res.status(500).json({ message: 'Failed to load feedback' });
  }
};

// Admin: get all feedback
exports.getAllFeedback = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT f.*
       FROM feedback f
       ORDER BY f.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('Error fetching feedback:', err);
    res.status(500).json({ message: 'Error fetching feedback' });
  }
};

// Admin: approve feedback
exports.approveFeedback = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('UPDATE feedback SET is_approved = 1 WHERE id = ?', [id]);
    res.json({ message: 'Feedback approved' });
  } catch (err) {
    console.error('Error approving feedback:', err);
    res.status(500).json({ message: 'Failed to approve feedback' });
  }
};

// Admin: delete feedback
exports.deleteFeedback = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM feedback WHERE id = ?', [id]);
    res.json({ message: 'Feedback deleted' });
  } catch (err) {
    console.error('Error deleting feedback:', err);
    res.status(500).json({ message: 'Failed to delete feedback' });
  }
};

// Admin: export feedback to Excel
exports.exportFeedback = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM feedback ORDER BY created_at DESC');

    const ExcelJS = require('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Feedback');

    sheet.columns = [
      { header: 'ID', key: 'id', width: 5 },
      { header: 'Destination', key: 'destination_resort', width: 25 },
      { header: 'Visit Date', key: 'visit_date', width: 12 },
      { header: 'Overall Rating', key: 'overall_satisfaction', width: 10 },
      { header: 'Accommodation', key: 'rating_accommodation', width: 12 },
      { header: 'Food', key: 'rating_food', width: 8 },
      { header: 'Staff', key: 'rating_staff', width: 8 },
      { header: 'Cleanliness', key: 'rating_cleanliness', width: 10 },
      { header: 'Facilities', key: 'rating_facilities', width: 10 },
      { header: 'Value for Money', key: 'rating_value', width: 10 },
      { header: 'Liked Most', key: 'liked_most', width: 30 },
      { header: 'Improve Suggestion', key: 'improve_suggestion', width: 30 },
      { header: 'Recommend', key: 'recommend', width: 8 },
      { header: 'Visit Again', key: 'visit_again', width: 8 },
      { header: 'Heard About', key: 'hear_about', width: 12 },
      { header: 'Coming From', key: 'coming_from', width: 12 },
      { header: 'Region/City', key: 'region_city', width: 15 },
      { header: 'Country', key: 'country', width: 15 },
      { header: 'Contact Name', key: 'contact_name', width: 20 },
      { header: 'Phone', key: 'contact_phone', width: 15 },
      { header: 'Email', key: 'contact_email', width: 25 },
      { header: 'Additional Comment', key: 'additional_comment', width: 40 },
      { header: 'Created At', key: 'created_at', width: 20 },
    ];

    rows.forEach(row => sheet.addRow(row));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=feedback.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export feedback error:', err);
    res.status(500).json({ message: 'Export failed' });
  }
};
