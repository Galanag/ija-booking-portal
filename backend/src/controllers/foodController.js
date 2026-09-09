const db = require('../config/db');

// Public: get categories and items for a branch
exports.getMenu = async (req, res) => {
  const { branchId } = req.query;
  if (!branchId) return res.status(400).json({ message: 'Branch ID required' });

  try {
    const [categories] = await db.query(
      'SELECT * FROM food_categories WHERE branch_id = ? ORDER BY display_order',
      [branchId]
    );
    const [items] = await db.query(
      `SELECT fi.*, fc.category_name 
       FROM food_items fi 
       JOIN food_categories fc ON fi.category_id = fc.id 
       WHERE fc.branch_id = ? AND fi.is_available = 1 
       ORDER BY fc.display_order, fi.name`,
      [branchId]
    );
    res.json({ categories, items });
  } catch (err) {
    console.error('Error fetching menu:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Public: create food order (now requires booking_id)
exports.createOrder = async (req, res) => {
  const {
    branch_id,
    customer_name,
    customer_phone,
    customer_email,
    delivery_option,
    delivery_address,
    items,
    booking_id
  } = req.body;

  if (!branch_id || !customer_name || !customer_phone || !customer_email || !items || items.length === 0) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  // ✅ Booking ID is required for food ordering
  if (!booking_id) {
    return res.status(400).json({ message: 'A valid Booking ID is required to order food.' });
  }

  const order_ref = 'FOOD-' + Math.random().toString(36).substr(2, 8).toUpperCase();
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // ✅ Verify booking_id exists and is active
    const [bookingRows] = await connection.query(
      'SELECT id FROM bookings WHERE order_id = ? AND status IN ("pending","confirmed","checked_in")',
      [booking_id]
    );
    if (bookingRows.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Invalid or inactive Booking ID. Food ordering is only for guests with an active booking.' });
    }

    // Calculate total and validate each item
    let total = 0;
    for (const item of items) {
      const [rows] = await connection.query(
        'SELECT id, price FROM food_items WHERE id = ? AND is_available = 1',
        [item.id]
      );
      if (rows.length === 0) {
        await connection.rollback();
        return res.status(400).json({ message: `Item ${item.id} not available` });
      }
      total += rows[0].price * item.quantity;
    }

    // Insert order (booking_id is stored)
    await connection.query(
      `INSERT INTO food_orders (order_ref, customer_name, customer_phone, customer_email, branch_id, delivery_option, delivery_address, total_amount, booking_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [order_ref, customer_name, customer_phone, customer_email, branch_id, delivery_option, delivery_address, total, booking_id]
    );

    // Get the inserted order ID
    const [orderResult] = await connection.query('SELECT id FROM food_orders WHERE order_ref = ?', [order_ref]);
    const orderId = orderResult[0].id;

    // Insert each order item
    for (const item of items) {
      const [foodRows] = await connection.query('SELECT price FROM food_items WHERE id = ?', [item.id]);
      await connection.query(
        'INSERT INTO food_order_items (food_order_id, food_item_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.id, item.quantity, foodRows[0].price]
      );
    }

    await connection.commit();
    res.status(201).json({ order_ref, total_amount: total, booking_valid: true });
  } catch (err) {
    await connection.rollback();
    console.error('Food order error:', err);
    res.status(500).json({ message: 'Order failed' });
  } finally {
    connection.release();
  }
};

// Admin: manage categories
exports.getCategories = async (req, res) => {
  try {
    const [categories] = await db.query('SELECT * FROM food_categories ORDER BY display_order');
    res.json(categories);
  } catch (err) {
    console.error('Error fetching categories:', err);
    res.status(500).json({ message: 'Failed to load categories' });
  }
};

exports.createCategory = async (req, res) => {
  const { branch_id, category_name, display_order } = req.body;
  if (!branch_id || !category_name) return res.status(400).json({ message: 'Branch and category name are required' });

  try {
    await db.query(
      'INSERT INTO food_categories (branch_id, category_name, display_order) VALUES (?, ?, ?)',
      [branch_id, category_name.trim(), display_order || 0]
    );
    res.status(201).json({ message: 'Category created' });
  } catch (err) {
    console.error('Error creating category:', err);
    res.status(500).json({ message: 'Failed to create category' });
  }
};

exports.updateCategory = async (req, res) => {
  const { id } = req.params;
  const { category_name, display_order, branch_id } = req.body;
  try {
    await db.query(
      'UPDATE food_categories SET category_name = ?, display_order = ?, branch_id = ? WHERE id = ?',
      [category_name.trim(), display_order, branch_id, id]
    );
    res.json({ message: 'Category updated' });
  } catch (err) {
    console.error('Error updating category:', err);
    res.status(500).json({ message: 'Failed to update category' });
  }
};

exports.deleteCategory = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM food_categories WHERE id = ?', [id]);
    res.json({ message: 'Category deleted' });
  } catch (err) {
    console.error('Error deleting category:', err);
    res.status(500).json({ message: 'Failed to delete category' });
  }
};

// Admin: manage food items (with image support)
exports.getItems = async (req, res) => {
  const { category_id } = req.query;
  let query = 'SELECT * FROM food_items';
  const params = [];
  if (category_id) { query += ' WHERE category_id = ?'; params.push(category_id); }
  try {
    const [items] = await db.query(query, params);
    res.json(items);
  } catch (err) {
    console.error('Error fetching food items:', err);
    res.status(500).json({ message: 'Failed to load items' });
  }
};

exports.createItem = async (req, res) => {
  const { category_id, name, description, price, is_available } = req.body;
  const image_url = req.file ? '/uploads/' + req.file.filename : null;

  if (!category_id || !name || price === undefined) {
    return res.status(400).json({ message: 'Category, name, and price are required' });
  }

  try {
    await db.query(
      'INSERT INTO food_items (category_id, name, description, price, image_url, is_available) VALUES (?,?,?,?,?,?)',
      [category_id, name.trim(), description || null, price, image_url, is_available !== undefined ? is_available : 1]
    );
    res.status(201).json({ message: 'Food item created' });
  } catch (err) {
    console.error('Error creating food item:', err);
    res.status(500).json({ message: 'Failed to create food item' });
  }
};

exports.updateItem = async (req, res) => {
  const { id } = req.params;
  const { name, description, price, is_available, category_id, existing_image_url } = req.body;
  const image_url = req.file ? '/uploads/' + req.file.filename : (existing_image_url || null);

  try {
    await db.query(
      'UPDATE food_items SET name=?, description=?, price=?, image_url=?, is_available=?, category_id=? WHERE id=?',
      [name?.trim(), description, price, image_url, is_available, category_id, id]
    );
    res.json({ message: 'Food item updated' });
  } catch (err) {
    console.error('Error updating food item:', err);
    res.status(500).json({ message: 'Failed to update food item' });
  }
};

exports.deleteItem = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM food_items WHERE id = ?', [id]);
    res.json({ message: 'Food item deleted' });
  } catch (err) {
    console.error('Error deleting food item:', err);
    res.status(500).json({ message: 'Failed to delete food item' });
  }
};

// Admin: view food orders
exports.getOrders = async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT fo.*, br.name as branch_name 
       FROM food_orders fo
       JOIN branches br ON fo.branch_id = br.id
       ORDER BY fo.created_at DESC`
    );
    for (let order of orders) {
      const [items] = await db.query(
        `SELECT foi.*, fi.name as item_name 
         FROM food_order_items foi
         JOIN food_items fi ON foi.food_item_id = fi.id
         WHERE foi.food_order_id = ?`,
        [order.id]
      );
      order.items = items;
    }
    res.json(orders);
  } catch (err) {
    console.error('Error fetching food orders:', err);
    res.status(500).json({ message: 'Error fetching food orders' });
  }
};

exports.updateOrderStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    await db.query('UPDATE food_orders SET status = ? WHERE id = ?', [status, id]);
    res.json({ message: 'Order status updated' });
  } catch (err) {
    console.error('Error updating order status:', err);
    res.status(500).json({ message: 'Failed to update status' });
  }
};