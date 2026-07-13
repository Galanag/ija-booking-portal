const db = require('../config/db');

// Helper: safely parse image_urls to an array
function parseImageUrls(activity) {
  if (!activity) return [];
  const raw = activity.image_urls;
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return []; // silently ignore broken JSON
  }
}

// Helper: ensure image_urls is always an array of strings
function cleanImageUrls(image_urls) {
  if (!image_urls) return [];
  if (Array.isArray(image_urls)) return image_urls.filter(url => typeof url === 'string');
  return [];
}

// -------------------------------------------------------------------
// PUBLIC
// -------------------------------------------------------------------

exports.getByBranch = async (req, res) => {
  const { branchId } = req.params;
  if (!branchId) {
    return res.status(400).json({ message: 'Branch ID is required' });
  }

  try {
    const [activities] = await db.query(
      'SELECT * FROM activities WHERE branch_id = ? AND is_active = 1 ORDER BY name',
      [branchId]
    );

    const result = activities.map(act => ({
      ...act,
      image_urls: parseImageUrls(act),
    }));

    res.json(result);
  } catch (err) {
    console.error('Error fetching activities (public):', err);
    res.status(500).json({ message: 'Failed to load activities. Please try again later.' });
  }
};

// -------------------------------------------------------------------
// ADMIN CRUD
// -------------------------------------------------------------------

exports.getAll = async (req, res) => {
  try {
    const [activities] = await db.query(
      `SELECT a.*, br.name AS branch_name
       FROM activities a
       JOIN branches br ON a.branch_id = br.id
       ORDER BY a.created_at DESC`
    );

    const result = activities.map(act => ({
      ...act,
      image_urls: parseImageUrls(act),
    }));

    res.json(result);
  } catch (err) {
    console.error('Error fetching all activities (admin):', err);
    res.status(500).json({ message: 'Failed to load activities.' });
  }
};

exports.create = async (req, res) => {
  const { branch_id, name, description, price } = req.body;

  // Validate required fields
  if (!branch_id || !name || price === undefined || price === null || isNaN(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ message: 'Please provide a valid name, branch, and price.' });
  }

  const image_urls = req.files ? req.files.map(f => '/uploads/' + f.filename) : [];

  try {
    await db.query(
      'INSERT INTO activities (branch_id, name, description, price, image_urls) VALUES (?, ?, ?, ?, ?)',
      [branch_id, name.trim(), (description || '').trim(), Number(price), JSON.stringify(image_urls)]
    );
    res.status(201).json({ message: 'Activity created successfully.' });
  } catch (err) {
    console.error('Error creating activity:', err);
    // MySQL specific duplicate? Not likely, but handle generic
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An activity with that name already exists for this branch.' });
    }
    res.status(500).json({ message: 'Failed to create activity. Please try again.' });
  }
};

exports.update = async (req, res) => {
  const { id } = req.params;
  const { branch_id, name, description, price, is_active, existing_images } = req.body;

  if (!id) return res.status(400).json({ message: 'Activity ID is required.' });
  if (name !== undefined && !name.trim()) return res.status(400).json({ message: 'Name cannot be empty.' });
  if (price !== undefined && (isNaN(Number(price)) || Number(price) < 0)) {
    return res.status(400).json({ message: 'Price must be a positive number.' });
  }

  // Build image array: keep existing if passed, then add new uploads
  let image_urls = cleanImageUrls(existing_images ? (Array.isArray(existing_images) ? existing_images : JSON.parse(existing_images || '[]')) : []);
  if (req.files && req.files.length > 0) {
    const newImages = req.files.map(f => '/uploads/' + f.filename);
    image_urls = image_urls.concat(newImages);
  }

  try {
    const [result] = await db.query(
      `UPDATE activities
       SET branch_id = ?, name = ?, description = ?, price = ?, is_active = ?, image_urls = ?
       WHERE id = ?`,
      [
        branch_id,
        name ? name.trim() : undefined,
        description !== undefined ? description.trim() : undefined,
        price !== undefined ? Number(price) : undefined,
        is_active !== undefined ? Number(is_active) : undefined,
        JSON.stringify(image_urls),
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Activity not found.' });
    }

    res.json({ message: 'Activity updated successfully.' });
  } catch (err) {
    console.error('Error updating activity:', err);
    res.status(500).json({ message: 'Failed to update activity.' });
  }
};

exports.delete = async (req, res) => {
  const { id } = req.params;
  if (!id) return res.status(400).json({ message: 'Activity ID is required.' });

  try {
    const [result] = await db.query('DELETE FROM activities WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Activity not found.' });
    }
    res.json({ message: 'Activity deleted successfully.' });
  } catch (err) {
    console.error('Error deleting activity:', err);
    res.status(500).json({ message: 'Failed to delete activity.' });
  }
};