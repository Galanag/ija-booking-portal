const db = require('../config/db');

// Unified inventory listing across rooms, activities, packages.
// Returns each product with type, name, capacity, price, active, branch.
exports.getInventory = async (req, res) => {
  const { type, branch_id } = req.query;
  try {
    const rooms = [];
    const activities = [];
    const packages = [];

    if (!type || type === 'room') {
      const [r] = await db.query(
        `SELECT rt.id, 'room' as type, rt.type_name as name, rt.adult_capacity as capacity,
                rt.base_price as price, rt.is_active as active, rt.branch_id, br.name as branch_name
         FROM room_types rt
         JOIN branches br ON rt.branch_id = br.id
         ${branch_id ? 'WHERE rt.branch_id = ?' : ''}
         ORDER BY rt.id DESC`,
        branch_id ? [branch_id] : []
      );
      rooms.push(...r);
    }

    if (!type || type === 'activity') {
      const [a] = await db.query(
        `SELECT a.id, 'activity' as type, a.name, NULL as capacity,
                a.price, a.is_active as active, a.branch_id, br.name as branch_name
         FROM activities a
         JOIN branches br ON a.branch_id = br.id
         ${branch_id ? 'WHERE a.branch_id = ?' : ''}
         ORDER BY a.id DESC`,
        branch_id ? [branch_id] : []
      );
      activities.push(...a);
    }

    if (!type || type === 'package') {
      const [p] = await db.query(
        `SELECT pk.id, 'package' as type, pk.name, NULL as capacity,
                pk.base_price_per_person as price, pk.is_active as active, pk.branch_id, br.name as branch_name
         FROM packages pk
         JOIN branches br ON pk.branch_id = br.id
         ${branch_id ? 'WHERE pk.branch_id = ?' : ''}
         ORDER BY pk.id DESC`,
        branch_id ? [branch_id] : []
      );
      packages.push(...p);
    }

    res.json({ rooms, activities, packages });
  } catch (err) {
    console.error('Inventory error:', err);
    res.status(500).json({ message: 'Failed to load inventory' });
  }
};

// Update capacity / price / active for a product (room, activity, or package).
exports.updateInventoryItem = async (req, res) => {
  const { id } = req.params;
  const { type, capacity, price, active } = req.body;

  try {
    if (type === 'room') {
      await db.query(
        'UPDATE room_types SET adult_capacity = COALESCE(?, adult_capacity), base_price = COALESCE(?, base_price), is_active = COALESCE(?, is_active) WHERE id = ?',
        [capacity, price, active, id]
      );
    } else if (type === 'activity') {
      await db.query(
        'UPDATE activities SET price = COALESCE(?, price), is_active = COALESCE(?, is_active) WHERE id = ?',
        [price, active, id]
      );
    } else if (type === 'package') {
      await db.query(
        'UPDATE packages SET base_price_per_person = COALESCE(?, base_price_per_person), is_active = COALESCE(?, is_active) WHERE id = ?',
        [price, active, id]
      );
    } else {
      return res.status(400).json({ message: 'Invalid product type' });
    }
    res.json({ message: 'Item updated' });
  } catch (err) {
    console.error('Update inventory error:', err);
    res.status(500).json({ message: 'Failed to update item' });
  }
};

// Delete a product (room, activity, or package).
exports.deleteInventoryItem = async (req, res) => {
  const { id } = req.params;
  const { type } = req.query;

  try {
    if (type === 'room') {
      await db.query('DELETE FROM room_types WHERE id = ?', [id]);
    } else if (type === 'activity') {
      await db.query('DELETE FROM activities WHERE id = ?', [id]);
    } else if (type === 'package') {
      await db.query('DELETE FROM packages WHERE id = ?', [id]);
    } else {
      return res.status(400).json({ message: 'Invalid product type' });
    }
    res.json({ message: 'Item deleted' });
  } catch (err) {
    console.error('Delete inventory error:', err);
    res.status(500).json({ message: 'Failed to delete item' });
  }
};
