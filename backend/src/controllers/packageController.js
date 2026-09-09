const db = require('../config/db');

// ---------- Helpers ----------
function parseJSONArray(field) {
  if (!field) return [];
  if (Array.isArray(field)) return field;
  try {
    const parsed = JSON.parse(field);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    console.warn('Invalid JSON in package field:', field);
    return [];
  }
}

function safeNumber(value, fallback = 0) {
  const num = Number(value);
  return isNaN(num) ? fallback : num;
}

function validatePackageInput(body) {
  const errors = [];
  if (!body.branch_id) errors.push('Branch ID is required');
  if (!body.name || !String(body.name).trim()) errors.push('Name is required');
  if (body.base_price_per_person === undefined || isNaN(Number(body.base_price_per_person)) || Number(body.base_price_per_person) < 0) {
    errors.push('Base price per person must be a positive number');
  }
  if (body.discount_percent !== undefined && (isNaN(Number(body.discount_percent)) || Number(body.discount_percent) < 0 || Number(body.discount_percent) > 100)) {
    errors.push('Discount percent must be between 0 and 100');
  }
  return errors;
}

// ---------- Public: get packages for a branch (or all) ----------
exports.getByBranch = async (req, res) => {
  const { branchId } = req.params;

  try {
    let query = `
      SELECT p.*, br.name AS branch_name
      FROM packages p
      JOIN branches br ON p.branch_id = br.id
      WHERE p.is_active = 1
    `;
    const params = [];

    if (branchId && branchId !== 'all') {
      query += ' AND p.branch_id = ?';
      params.push(branchId);
    }

    query += ' ORDER BY p.name';

    const [packages] = await db.query(query, params);
    const result = packages.map(pkg => ({
      ...pkg,
      included: parseJSONArray(pkg.included),
      excluded: parseJSONArray(pkg.excluded),
      image_urls: parseJSONArray(pkg.image_urls),
      base_price_per_person: safeNumber(pkg.base_price_per_person),
      discount_percent: safeNumber(pkg.discount_percent),
    }));

    res.json(result);
  } catch (err) {
    console.error('Error fetching public packages:', err);
    res.status(500).json({ message: 'Failed to load packages' });
  }
};

// ---------- Admin: get all packages (with optional filters & pagination) ----------
exports.getAll = async (req, res) => {
  const { branch_id, is_active, search, limit, offset } = req.query;

  try {
    let query = `
      SELECT p.*, br.name AS branch_name
      FROM packages p
      JOIN branches br ON p.branch_id = br.id
    `;
    const conditions = [];
    const params = [];

    if (branch_id) {
      conditions.push('p.branch_id = ?');
      params.push(branch_id);
    }
    if (is_active !== undefined) {
      conditions.push('p.is_active = ?');
      params.push(is_active === '1' ? 1 : 0);
    }
    if (search) {
      conditions.push('(p.name LIKE ? OR p.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY p.id DESC';

    // Pagination
    if (limit) {
      query += ' LIMIT ?';
      params.push(parseInt(limit));
    }
    if (offset) {
      query += ' OFFSET ?';
      params.push(parseInt(offset));
    }

    const [packages] = await db.query(query, params);
    const result = packages.map(pkg => ({
      ...pkg,
      included: parseJSONArray(pkg.included),
      excluded: parseJSONArray(pkg.excluded),
      image_urls: parseJSONArray(pkg.image_urls),
      base_price_per_person: safeNumber(pkg.base_price_per_person),
      discount_percent: safeNumber(pkg.discount_percent),
    }));

    res.json(result);
  } catch (err) {
    console.error('Error fetching all packages (admin):', err);
    res.status(500).json({ message: 'Failed to load packages' });
  }
};

// ---------- Admin: create package ----------
exports.create = async (req, res) => {
  const validationErrors = validatePackageInput(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ message: validationErrors.join(', ') });
  }

  const {
    branch_id,
    name,
    description,
    base_price_per_person,
    included,
    excluded,
    times,
    availability,
    is_active,
    discount_percent,
  } = req.body;

  const image_urls = req.files ? req.files.map(f => '/uploads/' + f.filename) : [];

  try {
    await db.query(
      `INSERT INTO packages (
        branch_id, name, description, base_price_per_person,
        included, excluded, times, availability,
        image_urls, is_active, discount_percent
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        branch_id,
        name.trim(),
        description || null,
        base_price_per_person,
        JSON.stringify(included || []),
        JSON.stringify(excluded || []),
        times || null,
        availability || null,
        JSON.stringify(image_urls),
        is_active !== undefined ? is_active : 1,
        discount_percent || 0,
      ]
    );
    res.status(201).json({ message: 'Package created' });
  } catch (err) {
    console.error('Error creating package:', err);
    res.status(500).json({ message: 'Failed to create package' });
  }
};

// ---------- Admin: update package ----------
exports.update = async (req, res) => {
  const { id } = req.params;
  if (!id) return res.status(400).json({ message: 'Package ID is required' });

  const validationErrors = validatePackageInput(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({ message: validationErrors.join(', ') });
  }

  const {
    branch_id,
    name,
    description,
    base_price_per_person,
    included,
    excluded,
    times,
    availability,
    is_active,
    discount_percent,
    existing_images,
  } = req.body;

  let image_urls = [];
  if (existing_images) {
    image_urls = parseJSONArray(existing_images);
  }
  if (req.files && req.files.length > 0) {
    const newImages = req.files.map(f => '/uploads/' + f.filename);
    image_urls = image_urls.concat(newImages);
  }

  try {
    const [result] = await db.query(
      `UPDATE packages SET
        branch_id = ?, name = ?, description = ?, base_price_per_person = ?,
        included = ?, excluded = ?, times = ?, availability = ?,
        image_urls = ?, is_active = ?, discount_percent = ?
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
        JSON.stringify(image_urls),
        is_active,
        discount_percent || 0,
        id,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Package not found' });
    }

    res.json({ message: 'Package updated' });
  } catch (err) {
    console.error('Error updating package:', err);
    res.status(500).json({ message: 'Failed to update package' });
  }
};

// ---------- Admin: delete package ----------
exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await db.query('DELETE FROM packages WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Package not found' });
    }
    res.json({ message: 'Package deleted' });
  } catch (err) {
    console.error('Error deleting package:', err);
    res.status(500).json({ message: 'Failed to delete package' });
  }
};