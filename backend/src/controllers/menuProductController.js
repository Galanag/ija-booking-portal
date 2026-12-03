const db = require('../config/db');

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function adminOnly(req, res, next) {
  const roles = ['super_admin', 'head_office', 'branch_manager'];
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
}

// ---------- GET /api/admin/menu – paginated, filtered ----------
exports.getMenu = async (req, res) => {
  try {
    const {
      branch,
      parent_category,
      category,
      is_active,
      q,
      page = 1,
      limit = 20,
    } = req.query;

    let where = '1=1';
    const params = [];

    if (branch) {
      where += ' AND m.branch = ?';
      params.push(branch);
    }
    if (parent_category) {
      where += ' AND m.parent_category = ?';
      params.push(parent_category);
    }
    if (category) {
      where += ' AND m.category = ?';
      params.push(category);
    }
    if (is_active !== undefined) {
      where += ' AND m.is_active = ?';
      params.push(is_active === '1' ? 1 : 0);
    }
    if (q) {
      where += ' AND (m.name LIKE ? OR m.code LIKE ?)';
      params.push(`%${q}%`, `%${q}%`);
    }

    const countQuery = `SELECT COUNT(*) as total FROM menu_products m WHERE ${where}`;
    const [[{ total }]] = await db.query(countQuery, params);

    const offset = (Number(page) - 1) * Number(limit);
    const limitVal = Number(limit);
    const offsetVal = Number(offset);

    const rowsQuery = `SELECT m.*, u.full_name as creator_name
                   FROM menu_products m
                   LEFT JOIN users u ON m.created_by = u.id
                   WHERE ${where}
                   ORDER BY m.sort_order, m.name
                   LIMIT ? OFFSET ?`;
    const [rows] = await db.query(rowsQuery, [...params, limitVal, offsetVal]);

    res.json({ rows, total });
  } catch (err) {
    console.error('Error fetching menu products:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- GET /api/admin/menu/meta – filter options ----------
exports.getMenuMeta = async (req, res) => {
  try {
    const [branches] = await db.query(
      `SELECT DISTINCT branch FROM menu_products WHERE is_active = 1 ORDER BY branch`
    );
    const [parentCategories] = await db.query(
      `SELECT DISTINCT parent_category FROM menu_products WHERE is_active = 1 ORDER BY parent_category`
    );
    const [categories] = await db.query(
      `SELECT DISTINCT category FROM menu_products WHERE is_active = 1 ORDER BY category`
    );

    res.json({
      branches: branches.map(r => r.branch),
      parent_categories: parentCategories.map(r => r.parent_category),
      categories: categories.map(r => r.category),
    });
  } catch (err) {
    console.error('Error fetching menu meta:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- GET /api/admin/menu/:id – single ----------
exports.getMenuProduct = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT m.*, u.full_name as creator_name
       FROM menu_products m
       LEFT JOIN users u ON m.created_by = u.id
       WHERE m.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error('Error fetching menu product:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- POST /api/admin/menu – create ----------
exports.createMenuProduct = async (req, res) => {
  try {
    const { name, code, branch, parent_category, category, price, uom, sort_order, is_active } = req.body;

    const finalCode = code ? String(code) : `AUTO-${Date.now()}`;
    const finalSlug = `${slugify(name)}-${finalCode}`.replace(/-+$/g, '');

    const [result] = await db.query(
      `INSERT INTO menu_products
         (code, name, slug, branch, parent_category, category, description, price, base_price, uom, image_url, emoji, is_active, sort_order, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL, ?, NULL, NULL, ?, ?, NULL, NULL, NOW(), NOW())`,
      [
        finalCode,
        String(name),
        finalSlug,
        branch,
        parent_category,
        String(category),
        parseFloat(price) || 0,
        String(uom || 'Pcs'),
        is_active === undefined ? 1 : (is_active ? 1 : 0),
        sort_order !== undefined ? sort_order : 0,
      ]
    );

    const [rows] = await db.query(
      `SELECT m.*, u.full_name as creator_name
       FROM menu_products m
       LEFT JOIN users u ON m.created_by = u.id
       WHERE m.id = ?`,
      [result.insertId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Error creating menu product:', err);
    res.status(500).json({ message: 'Server error', detail: err.message });
  }
};

// ---------- PATCH /api/admin/menu/:id – partial update ----------
exports.updateMenuProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};

    if (req.body.name) updates.name = req.body.name;
    if (req.body.code) updates.code = req.body.code;
    if (req.body.branch) updates.branch = req.body.branch;
    if (req.body.parent_category) updates.parent_category = req.body.parent_category;
    if (req.body.category) updates.category = req.body.category;
    if (req.body.price !== undefined) updates.price = parseFloat(req.body.price);
    if (req.body.uom) updates.uom = req.body.uom;
    if (req.body.sort_order !== undefined) updates.sort_order = req.body.sort_order;
    if (req.body.is_active !== undefined) updates.is_active = req.body.is_active;

    if (req.body.name || req.body.code) {
      const name = req.body.name || updates.name;
      const code = req.body.code || updates.code;
      updates.slug = `${slugify(name)}-${code}`.replace(/-+$/g, '');
    }

    const fields = Object.keys(updates);
    if (fields.length > 0) {
      const sets = fields.map(f => `${f} = ?`).join(', ');
      await db.query(`UPDATE menu_products SET ${sets}, updated_at = NOW() WHERE id = ?`, [...fields.map(f => updates[f]), id]);

      const check = await db.query('SELECT id FROM menu_products WHERE id = ?', [id]);
      if (check[0].length === 0) {
        return res.status(404).json({ message: 'Product not found' });
      }
    }

    const [rows] = await db.query(
      `SELECT m.*, u.full_name as creator_name
       FROM menu_products m
       LEFT JOIN users u ON m.created_by = u.id
       WHERE m.id = ?`,
      [id]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error('Error updating menu product:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- DELETE /api/admin/menu/:id – hard delete ----------
exports.deleteMenuProduct = async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM menu_products WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    console.error('Error deleting menu product:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- POST /api/admin/menu/bulk – bulk activate/deactivate ----------
exports.bulkMenuProduct = async (req, res) => {
  try {
    const { ids, is_active } = req.body;
    await db.query(
      'UPDATE menu_products SET is_active = ?, updated_at = NOW() WHERE id IN (?)',
      [is_active ? 1 : 0, ids]
    );
    res.json({ message: `${ids.length} products updated successfully` });
  } catch (err) {
    console.error('Error bulk updating menu products:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ---------- POST /api/admin/menu/:id/image – multipart upload ----------
exports.uploadMenuProductImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    await db.query('UPDATE menu_products SET image_url = ?, updated_at = NOW() WHERE id = ?', [imageUrl, req.params.id]);
    const [rows] = await db.query(
      `SELECT m.*, u.full_name as creator_name
       FROM menu_products m
       LEFT JOIN users u ON m.created_by = u.id
       WHERE m.id = ?`,
      [req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error('Error uploading menu product image:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getMenu,
  getMenuMeta,
  getMenuProduct,
  createMenuProduct,
  updateMenuProduct,
  deleteMenuProduct,
  bulkMenuProduct,
  uploadMenuProductImage,
};
