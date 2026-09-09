const db = require('../config/db');

exports.getBranches = async (req, res) => {
  try {
    const [branches] = await db.query('SELECT * FROM branches WHERE is_active = 1');
    res.json(branches);
  } catch (err) {
    console.error('Get branches error:', err);
    res.status(500).json({ message: 'Error fetching branches' });
  }
};