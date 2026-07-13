const db = require('../config/db');

// Helper: safely parse a JSON field that might already be an object
function safeJSON(field) {
  if (!field) return [];
  if (typeof field === 'object') return field;
  try {
    const parsed = JSON.parse(field);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('JSON parse error:', e, field);
    return [];
  }
}

// Public: get packages for a branch (or all)
exports.getByBranch = async (req, res) => {
  const { branchId } = req.params;
  try {
    let query = `SELECT p.*, br.name AS branch_name FROM packages p JOIN branches br ON p.branch_id = br.id WHERE p.is_active = 1`;
    const params = [];
    if (branchId && branchId !== 'all') {
      query += ' AND p.branch_id = ?';
      params.push(branchId);
    }
    query += ' ORDER BY p.name';

    const [packages] = await db.query(query, params);
    const result = packages.map(pkg => ({
      ...pkg,
      included: safeJSON(pkg.included),
      excluded: safeJSON(pkg.excluded),
    }));
    res.json(result);
  } catch (err) {
    console.error('Error fetching public packages:', err);
    res.status(500).json({ message: 'Failed to load packages' });
  }
};

// Admin: get all packages (including inactive)
exports.getAll = async (req, res) => {
  try {
    const [packages] = await db.query(
      'SELECT p.*, br.name AS branch_name FROM packages p JOIN branches br ON p.branch_id = br.id ORDER BY p.id DESC'
    );
    const result = packages.map(pkg => ({
      ...pkg,
      included: safeJSON(pkg.included),
      excluded: safeJSON(pkg.excluded),
    }));
    res.json(result);
  } catch (err) {
    console.error('Error fetching all packages (admin):', err);
    res.status(500).json({ message: 'Failed to load packages' });
  }
};

// Admin: create package
exports.create = async (req, res) => {
  const {
    branch_id, name, description, base_price_per_person,
    included, excluded, times, availability, is_active, discount_percent
  } = req.body;

  if (!branch_id || !name || base_price_per_person === undefined) {
    return res.status(400).json({ message: 'Branch, name, and base price are required' });
  }

  const image_url = req.file ? '/uploads/' + req.file.filename : null;

  try {
    await db.query(
      `INSERT INTO packages (branch_id, name, description, base_price_per_person, included, excluded, times, availability, image_url, is_active, discount_percent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        branch_id,
        name.trim(),
        description || null,
        base_price_per_person,
        JSON.stringify(included || []),
        JSON.stringify(excluded || []),
        times || null,
        availability || null,
        image_url,
        is_active !== undefined ? is_active : 1,
        discount_percent || 0
      ]
    );
    res.status(201).json({ message: 'Package created' });
  } catch (err) {
    console.error('Error creating package:', err);
    res.status(500).json({ message: 'Failed to create package' });
  }
};

// Admin: update package
exports.update = async (req, res) => {
  const { id } = req.params;
  const {
    branch_id, name, description, base_price_per_person,
    included, excluded, times, availability, is_active, discount_percent
  } = req.body;

  const image_url = req.file ? '/uploads/' + req.file.filename : req.body.image_url;

  try {
    await db.query(
      `UPDATE packages SET
        branch_id = ?, name = ?, description = ?, base_price_per_person = ?,
        included = ?, excluded = ?, times = ?, availability = ?,
        image_url = ?, is_active = ?, discount_percent = ?
       WHERE id = ?`,
      [
        branch_id,
        name?.trim(),
        description,
        base_price_per_person,
        JSON.stringify(included || []),
        JSON.stringify(excluded || []),
        times,
        availability,
        image_url,
        is_active,
        discount_percent || 0,
        id
      ]
    );
    res.json({ message: 'Package updated' });
  } catch (err) {
    console.error('Error updating package:', err);
    res.status(500).json({ message: 'Failed to update package' });
  }
};

// Admin: delete package
exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM packages WHERE id = ?', [id]);
    res.json({ message: 'Package deleted' });
  } catch (err) {
    console.error('Error deleting package:', err);
    res.status(500).json({ message: 'Failed to delete package' });
  }
};