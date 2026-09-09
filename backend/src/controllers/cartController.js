const db = require('../config/db');

// Helper: get or create the single cart for a user
async function getOrCreateCart(connection, userId) {
  const [carts] = await connection.query('SELECT id FROM carts WHERE user_id = ?', [userId]);
  if (carts.length > 0) return carts[0].id;
  const [result] = await connection.query('INSERT INTO carts (user_id) VALUES (?)', [userId]);
  return result.insertId;
}

// GET /api/cart – all items for the current user
exports.getCart = async (req, res) => {
  const userId = req.user && req.user.id;
  if (!userId) return res.status(401).json({ message: 'Authentication required' });

  try {
    const [items] = await db.query(
      `SELECT ci.*
       FROM cart_items ci
       JOIN carts c ON ci.cart_id = c.id
       WHERE c.user_id = ?
       ORDER BY ci.created_at ASC`,
      [userId]
    );

    // Parse JSON columns safely
    const parsed = items.map((it) => {
      try { it.guest_names = typeof it.guest_names === 'string' ? JSON.parse(it.guest_names) : (it.guest_names || []); }
      catch { it.guest_names = []; }
      try { it.meta = typeof it.meta === 'string' ? JSON.parse(it.meta) : (it.meta || {}); }
      catch { it.meta = {}; }
      return it;
    });

    res.json(parsed);
  } catch (err) {
    console.error('Get cart error:', err);
    res.status(500).json({ message: 'Failed to load cart' });
  }
};
// POST /api/cart – add or merge an item
exports.addToCart = async (req, res) => {
  const userId = req.user && req.user.id;
  if (!userId) return res.status(401).json({ message: 'Authentication required' });

  const {
    product_type,
    product_id,
    quantity = 1,
    unit_price = 0,
    product_name = null,
    date_from = null,
    date_to = null,
    guest_names = [],
    meta = {},
  } = req.body;

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const cartId = await getOrCreateCart(connection, userId);

    // If the same product (type+id) already exists for the same date range, merge quantities
    const [existing] = await connection.query(
      `SELECT id, quantity FROM cart_items
       WHERE cart_id = ? AND product_type = ? AND product_id = ?
         AND ((date_from IS NULL AND ? IS NULL) OR date_from = ?)
         AND ((date_to IS NULL AND ? IS NULL) OR date_to = ?)
       LIMIT 1`,
      [cartId, product_type, product_id, date_from, date_from, date_to, date_to]
    );

    let itemId;
    if (existing.length > 0) {
      itemId = existing[0].id;
      await connection.query(
        'UPDATE cart_items SET quantity = quantity + ? WHERE id = ?',
        [quantity, itemId]
      );
    } else {
      const [result] = await connection.query(
        `INSERT INTO cart_items
          (cart_id, product_type, product_id, quantity, unit_price, product_name, date_from, date_to, guest_names, meta)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cartId,
          product_type,
          product_id,
          quantity,
          unit_price,
          product_name,
          date_from,
          date_to,
          JSON.stringify(guest_names || []),
          JSON.stringify(meta || {}),
        ]
      );
      itemId = result.insertId;
    }

    await connection.commit();

    const [items] = await db.query('SELECT * FROM cart_items WHERE id = ?', [itemId]);
    const item = items[0];
    try { item.guest_names = typeof item.guest_names === 'string' ? JSON.parse(item.guest_names) : (item.guest_names || []); }
    catch { item.guest_names = []; }
    try { item.meta = typeof item.meta === 'string' ? JSON.parse(item.meta) : (item.meta || {}); }
    catch { item.meta = {}; }

    res.status(201).json(item);
  } catch (err) {
    await connection.rollback();
    console.error('Add to cart error:', err);
    res.status(500).json({ message: 'Failed to add item to cart' });
  } finally {
    connection.release();
  }
};
// PUT /api/cart/:itemId – update quantity of one item (ownership verified)
exports.updateCartItem = async (req, res) => {
  const userId = req.user && req.user.id;
  if (!userId) return res.status(401).json({ message: 'Authentication required' });
  const { itemId } = req.params;
  const { quantity } = req.body;

  const qty = parseInt(quantity, 10);
  if (isNaN(qty) || qty < 1 || qty > 20) {
    return res.status(400).json({ message: 'Quantity must be between 1 and 20' });
  }

  try {
    const [result] = await db.query(
      `UPDATE cart_items ci
       JOIN carts c ON ci.cart_id = c.id
       SET ci.quantity = ?
       WHERE ci.id = ? AND c.user_id = ?`,
      [qty, itemId, userId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }
    res.json({ message: 'Quantity updated' });
  } catch (err) {
    console.error('Update cart item error:', err);
    res.status(500).json({ message: 'Failed to update item' });
  }
};

// DELETE /api/cart/:itemId – remove one item (ownership verified)

// DELETE /api/cart/:itemId – remove one item (ownership verified)
exports.removeFromCart = async (req, res) => {
  const userId = req.user && req.user.id;
  if (!userId) return res.status(401).json({ message: 'Authentication required' });
  const { itemId } = req.params;

  try {
    const [result] = await db.query(
      `DELETE ci FROM cart_items ci
       JOIN carts c ON ci.cart_id = c.id
       WHERE ci.id = ? AND c.user_id = ?`,
      [itemId, userId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }
    res.json({ message: 'Item removed' });
  } catch (err) {
    console.error('Remove from cart error:', err);
    res.status(500).json({ message: 'Failed to remove item' });
  }
};


// DELETE /api/cart – clear all items for the user
exports.clearCart = async (req, res) => {
  const userId = req.user && req.user.id;
  if (!userId) return res.status(401).json({ message: 'Authentication required' });

  try {
    await db.query(
      `DELETE ci FROM cart_items ci
       JOIN carts c ON ci.cart_id = c.id
       WHERE c.user_id = ?`,
      [userId]
    );
    res.json({ message: 'Cart cleared' });
  } catch (err) {
    console.error('Clear cart error:', err);
    res.status(500).json({ message: 'Failed to clear cart' });
  }
};

// POST /api/cart/merge – merge a guest (localStorage) cart into the server cart after login
exports.mergeCart = async (req, res) => {
  const userId = req.user && req.user.id;
  if (!userId) return res.status(401).json({ message: 'Authentication required' });

  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.json({ message: 'Nothing to merge', merged: 0 });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const cartId = await getOrCreateCart(connection, userId);

    let merged = 0;
    for (const it of items) {
      const {
        product_type,
        product_id,
        quantity = 1,
        unit_price = 0,
        product_name = null,
        date_from = null,
        date_to = null,
        guest_names = [],
        meta = {},
      } = it || {};
      if (!product_type || !product_id) continue;

      const [existing] = await connection.query(
        `SELECT id, quantity FROM cart_items
         WHERE cart_id = ? AND product_type = ? AND product_id = ?
           AND ((date_from IS NULL AND ? IS NULL) OR date_from = ?)
           AND ((date_to IS NULL AND ? IS NULL) OR date_to = ?)
         LIMIT 1`,
        [cartId, product_type, product_id, date_from, date_from, date_to, date_to]
      );

      if (existing.length > 0) {
        await connection.query(
          'UPDATE cart_items SET quantity = quantity + ? WHERE id = ?',
          [quantity, existing[0].id]
        );
      } else {
        await connection.query(
          `INSERT INTO cart_items
            (cart_id, product_type, product_id, quantity, unit_price, product_name, date_from, date_to, guest_names, meta)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            cartId, product_type, product_id, quantity, unit_price,
            product_name, date_from, date_to,
            JSON.stringify(guest_names || []), JSON.stringify(meta || {}),
          ]
        );
      }
      merged += 1;
    }

    await connection.commit();
    res.json({ message: 'Cart merged', merged });
  } catch (err) {
    await connection.rollback();
    console.error('Merge cart error:', err);
    res.status(500).json({ message: 'Failed to merge cart' });
  } finally {
    connection.release();
  }
};

