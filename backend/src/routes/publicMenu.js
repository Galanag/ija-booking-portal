const router = require('express').Router();
const db = require('../config/db');

// ---------- GET /api/menu – public, active-only products ----------
router.get('/', async (req, res) => {
  try {
    const { branch, parent_category, category, q } = req.query;

    let where = 'is_active = 1';
    const params = [];

    if (branch) {
      where += ' AND branch = ?';
      params.push(branch);
    }
    if (parent_category) {
      where += ' AND parent_category = ?';
      params.push(parent_category);
    }
    if (category) {
      where += ' AND category = ?';
      params.push(category);
    }
    if (q) {
      where += ' AND (name LIKE ? OR code LIKE ?)';
      params.push(`%${q}%`, `%${q}%`);
    }

    const [rows] = await db.query(
      `SELECT id, code, name, slug, branch, parent_category, category, description,
              price, base_price, uom, image_url, emoji, is_active, sort_order,
              created_at, updated_at, created_by, updated_by
       FROM menu_products
       WHERE ${where}
       ORDER BY sort_order, name`,
      params
    );

    // Cache headers so admin edits appear within ~1 minute
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(rows);
  } catch (err) {
    console.error('Error fetching menu:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ---------- GET /api/menu/meta – public filter options ----------
router.get('/meta', async (req, res) => {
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

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      branches: branches.map(r => r.branch),
      parent_categories: parentCategories.map(r => r.parent_category),
      categories: categories.map(r => r.category),
    });
  } catch (err) {
    console.error('Error fetching menu meta:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;