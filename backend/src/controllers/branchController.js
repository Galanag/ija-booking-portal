exports.getBranches = async (req, res) => {
  try {
    const [branches] = await db.query('SELECT * FROM branches WHERE is_active = 1');
    res.json(branches);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching branches' });
  }
};