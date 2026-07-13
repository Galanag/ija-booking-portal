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
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Public: create food order
exports.createOrder = async (req, res) => {
  const { branch_id, customer_name, customer_phone, customer_email, delivery_option, delivery_address, items } = req.body;
  if (!branch_id || !customer_name || !customer_phone || !customer_email || !items || items.length === 0) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const order_ref = 'FOOD-' + Math.random().toString(36).substr(2, 8).toUpperCase();
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Calculate total & validate items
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

    // Insert order
    await connection.query(
      `INSERT INTO food_orders (order_ref, customer_name, customer_phone, customer_email, branch_id, delivery_option, delivery_address, total_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [order_ref, customer_name, customer_phone, customer_email, branch_id, delivery_option, delivery_address, total]
    );

    // Get order ID
    const [orderResult] = await connection.query('SELECT id FROM food_orders WHERE order_ref = ?', [order_ref]);
    const orderId = orderResult[0].id;

    // Insert order items
    for (const item of items) {
      const [foodRows] = await connection.query('SELECT price FROM food_items WHERE id = ?', [item.id]);
      await connection.query(
        'INSERT INTO food_order_items (food_order_id, food_item_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.id, item.quantity, foodRows[0].price]
      );
    }

    await connection.commit();
    res.status(201).json({ order_ref, total_amount: total });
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
  const [categories] = await db.query('SELECT * FROM food_categories ORDER BY display_order');
  res.json(categories);
};

exports.createCategory = async (req, res) => {
  const { branch_id, category_name, display_order } = req.body;
  await db.query('INSERT INTO food_categories (branch_id, category_name, display_order) VALUES (?, ?, ?)', 
    [branch_id, category_name, display_order || 0]);
  res.status(201).json({ message: 'Category created' });
};

exports.updateCategory = async (req, res) => {
  const { id } = req.params;
  const { category_name, display_order, branch_id } = req.body;
  await db.query('UPDATE food_categories SET category_name = ?, display_order = ?, branch_id = ? WHERE id = ?', 
    [category_name, display_order, branch_id, id]);
  res.json({ message: 'Category updated' });
};

exports.deleteCategory = async (req, res) => {
  const { id } = req.params;
  await db.query('DELETE FROM food_categories WHERE id = ?', [id]);
  res.json({ message: 'Category deleted' });
};

// Admin: manage food items
exports.getItems = async (req, res) => {
  const { category_id } = req.query;
  let query = 'SELECT * FROM food_items';
  const params = [];
  if (category_id) { query += ' WHERE category_id = ?'; params.push(category_id); }
  const [items] = await db.query(query, params);
  res.json(items);
};

exports.createItem = async (req, res) => {
  const { category_id, name, description, price, image_url } = req.body;
  await db.query('INSERT INTO food_items (category_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?)',
    [category_id, name, description, price, image_url || null]);
  res.status(201).json({ message: 'Item created' });
};

exports.updateItem = async (req, res) => {
  const { id } = req.params;
  const { name, description, price, image_url, is_available, category_id } = req.body;
  await db.query(
    'UPDATE food_items SET name=?, description=?, price=?, image_url=?, is_available=?, category_id=? WHERE id=?',
    [name, description, price, image_url, is_available, category_id, id]
  );
  res.json({ message: 'Item updated' });
};

exports.deleteItem = async (req, res) => {
  const { id } = req.params;
  await db.query('DELETE FROM food_items WHERE id = ?', [id]);
  res.json({ message: 'Item deleted' });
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
    // For each order, get items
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
    console.error(err);
    res.status(500).json({ message: 'Error fetching food orders' });
  }
};

exports.updateOrderStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  await db.query('UPDATE food_orders SET status = ? WHERE id = ?', [status, id]);
  res.json({ message: 'Order status updated' });
};

exports.createItem = async (req, res) => {
  const { category_id, name, description, price } = req.body;
  const image_url = req.file ? '/uploads/' + req.file.filename : null;
  await db.query('INSERT INTO food_items (category_id, name, description, price, image_url) VALUES (?,?,?,?,?)', [category_id, name, description, price, image_url]);
  res.status(201).json({ message: 'Item created' });
};

exports.updateItem = async (req, res) => {
  const { id } = req.params;
  const { name, description, price, is_available, category_id } = req.body;
  const image_url = req.file ? '/uploads/' + req.file.filename : req.body.image_url;
  await db.query('UPDATE food_items SET name=?, description=?, price=?, image_url=?, is_available=?, category_id=? WHERE id=?', [name, description, price, image_url, is_available, category_id, id]);
  res.json({ message: 'Item updated' });
};

exports.createOrder = async (req, res) => {
  const { branch_id, customer_name, customer_phone, customer_email, delivery_option, delivery_address, items, booking_id } = req.body;
  if (!branch_id || !customer_name || !customer_phone || !customer_email || !items || items.length === 0) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const order_ref = 'FOOD-' + Math.random().toString(36).substr(2, 8).toUpperCase();
  const connection = await db.getConnection();
  let bookingValid = false;

  try {
    await connection.beginTransaction();

    // If booking_id provided, check if it exists and is active
    if (booking_id) {
      const [bookingRows] = await connection.query(
        'SELECT id FROM bookings WHERE order_id = ? AND status IN ("pending","confirmed","checked_in")',
        [booking_id]
      );
      if (bookingRows.length > 0) bookingValid = true;
    }

    // Calculate total
    let total = 0;
    for (const item of items) {
      const [rows] = await connection.query('SELECT price FROM food_items WHERE id = ? AND is_available = 1', [item.id]);
      if (rows.length === 0) {
        await connection.rollback();
        return res.status(400).json({ message: `Item ${item.id} not available` });
      }
      total += rows[0].price * item.quantity;
    }

    await connection.query(
      `INSERT INTO food_orders (order_ref, customer_name, customer_phone, customer_email, branch_id, delivery_option, delivery_address, total_amount, booking_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [order_ref, customer_name, customer_phone, customer_email, branch_id, delivery_option, delivery_address, total, booking_id || null]
    );

    const [orderResult] = await connection.query('SELECT id FROM food_orders WHERE order_ref = ?', [order_ref]);
    const orderId = orderResult[0].id;

    for (const item of items) {
      const [foodRows] = await connection.query('SELECT price FROM food_items WHERE id = ?', [item.id]);
      await connection.query(
        'INSERT INTO food_order_items (food_order_id, food_item_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.id, item.quantity, foodRows[0].price]
      );
    }

    await connection.commit();
    res.status(201).json({ order_ref, total_amount: total, booking_valid: bookingValid });
  } catch (err) {
    await connection.rollback();
    console.error('Food order error:', err);
    res.status(500).json({ message: 'Order failed' });
  } finally {
    connection.release();
  }
};