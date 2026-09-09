const db = require('../config/db');
const emailService = require('../services/emailService');
const cache = require('../config/cache');

// ---------- Helper ----------
function branchFilter(user) {
  const roles = ['super_admin', 'head_office'];
  if (roles.includes(user.role)) return { clause: '', params: [] };
  return { clause: 'WHERE br.id = ?', params: [user.branch_id] };
}

// ---------- Dashboard ----------
exports.getDashboard = async (req, res) => {
  const filter = branchFilter(req.user);
  try {
    // Total bookings + pending
    const totalQuery = `SELECT COUNT(*) as totalBookings FROM bookings b JOIN room_types rt ON b.room_type_id = rt.id JOIN branches br ON rt.branch_id = br.id ${filter.clause}`;
    const pendingQuery = `SELECT COUNT(*) as pendingCount FROM bookings b JOIN room_types rt ON b.room_type_id = rt.id JOIN branches br ON rt.branch_id = br.id WHERE b.status = 'pending' ${filter.clause ? 'AND ' + filter.clause.slice(6) : ''}`;
    const [[{ totalBookings }]] = await db.query(totalQuery, filter.params);
    const [[{ pendingCount }]] = await db.query(pendingQuery, filter.params);

    // Total revenue from completed/paid bookings
    const [[{ totalRevenue }]] = await db.query(
      `SELECT COALESCE(SUM(b.total_amount), 0) as totalRevenue
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       WHERE b.payment_status = 'paid' ${filter.clause ? 'AND ' + filter.clause.slice(6) : ''}`,
      filter.params
    );

    // Bookings by status
    const [byStatusRows] = await db.query(
      `SELECT b.status, COUNT(*) as count
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       ${filter.clause ? 'WHERE ' + filter.clause.slice(6) : ''}
       GROUP BY b.status`,
      filter.params
    );
    const bookingsByStatus = { pending: 0, confirmed: 0, checked_in: 0, completed: 0, cancelled: 0 };
    byStatusRows.forEach(r => { bookingsByStatus[r.status] = r.count; });

    // Occupancy rate: average booked_rooms / total_rooms across future availability rows
    const [[{ occupancyRate }]] = await db.query(
      `SELECT CASE WHEN SUM(total_rooms) > 0
              THEN ROUND(SUM(booked_rooms) / SUM(total_rooms) * 100, 1)
              ELSE 0 END as occupancyRate
       FROM room_availability WHERE date >= CURDATE()`
    );

    // Popular activities (top 5)
    const [popularActivities] = await db.query(
      `SELECT a.id, a.name, COUNT(ba.id) as count
       FROM booking_activities ba
       JOIN activities a ON ba.activity_id = a.id
       JOIN bookings b ON ba.booking_id = b.id
       GROUP BY a.id, a.name
       ORDER BY count DESC LIMIT 5`
    );

    // Recent bookings (last 5)
    const [recentBookings] = await db.query(
      `SELECT b.id, b.order_id, b.customer_name, b.total_amount, b.status, b.created_at
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       ${filter.clause ? 'WHERE ' + filter.clause.slice(6) : ''}
       ORDER BY b.created_at DESC LIMIT 5`,
      filter.params
    );

    // Monthly revenue (last 6 months)
    const [monthlyRevenue] = await db.query(
      `SELECT DATE_FORMAT(b.created_at, '%Y-%m') as month,
              COALESCE(SUM(b.total_amount), 0) as total
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       WHERE b.payment_status = 'paid'
         AND b.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
         ${filter.clause ? 'AND ' + filter.clause.slice(6) : ''}
       GROUP BY month
       ORDER BY month ASC`,
      filter.params
    );

    res.json({
      totalBookings,
      pendingCount,
      totalRevenue: Number(totalRevenue) || 0,
      occupancyRate: Number(occupancyRate) || 0,
      bookingsByStatus,
      popularActivities,
      recentBookings,
      monthlyRevenue: monthlyRevenue.map(r => ({ month: r.month, total: Number(r.total) })),
      user: req.user,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: 'Failed to load dashboard' });
  }
};

// ---------- Bookings (admin, paginated + filters) ----------
exports.getAllBookings = async (req, res) => {
  const filter = branchFilter(req.user);
  const {
    status, start_date, end_date, order_id, branch_id,
    check_in_start, check_in_end, entrance_only, is_package,
    search, productType,
    page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'desc',
  } = req.query;

  let query = `SELECT b.*, rt.type_name, br.name as branch_name
    FROM bookings b
    JOIN room_types rt ON b.room_type_id = rt.id
    JOIN branches br ON rt.branch_id = br.id`;
  const conditions = [];
  const params = [];

  if (filter.clause) {
    conditions.push(filter.clause.slice(6));
    params.push(...filter.params);
  }
  if (status && status !== 'all') {
    const statuses = status.split(',').map(s => s.trim()).filter(Boolean);
    if (statuses.length) {
      conditions.push(`b.status IN (${statuses.map(() => '?').join(',')})`);
      params.push(...statuses);
    }
  }
  if (start_date) {
    conditions.push('b.created_at >= ?');
    params.push(start_date);
  }
  if (end_date) {
    conditions.push('b.created_at <= ?');
    params.push(end_date + ' 23:59:59');
  }
  if (order_id) {
    conditions.push('b.order_id LIKE ?');
    params.push(`%${order_id}%`);
  }
  if (branch_id) {
    conditions.push('br.id = ?');
    params.push(branch_id);
  }
  if (check_in_start) {
    conditions.push('b.check_in >= ?');
    params.push(check_in_start);
  }
  if (check_in_end) {
    conditions.push('b.check_in <= ?');
    params.push(check_in_end + ' 23:59:59');
  }
  if (entrance_only === '1') {
    conditions.push('b.room_type_id IS NULL');
  }
  if (is_package === '1') {
    conditions.push('b.is_package = 1');
  } else if (is_package === '0') {
    conditions.push('b.is_package = 0');
  }
  // Search across guest name, email, order ID
  if (search) {
    conditions.push('(b.customer_name LIKE ? OR b.customer_email LIKE ? OR b.order_id LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  // Filter by product type
  if (productType === 'room') {
    conditions.push('b.room_type_id IS NOT NULL');
  } else if (productType === 'activity') {
    conditions.push('b.room_type_id IS NULL AND b.is_package = 0');
  } else if (productType === 'package') {
    conditions.push('b.is_package = 1');
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  // Count total for pagination
  const countQuery = query.replace(/SELECT b\.\*, rt\.type_name, br\.name as branch_name/i, 'SELECT COUNT(*) as total');
  const [[{ total }]] = await db.query(countQuery, params);

  // Sorting
  const allowedSort = { created_at: 'b.created_at', total_amount: 'b.total_amount', status: 'b.status', check_in: 'b.check_in' };
  const sortCol = allowedSort[sortBy] || 'b.created_at';
  const order = sortOrder === 'asc' ? 'ASC' : 'DESC';
  query += ` ORDER BY ${sortCol} ${order}`;

  // Pagination
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (pageNum - 1) * limitNum;
  query += ` LIMIT ${limitNum} OFFSET ${offset}`;

  try {
    const [bookings] = await db.query(query, params);
    res.json({
      bookings,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    console.error('Error fetching bookings:', err);
    res.status(500).json({ message: 'Failed to load bookings' });
  }
};

exports.updateBookingStatus = async (req, res) => {
  const { id } = req.params;
  const { status, payment_status } = req.body;

  const validStatuses = ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    // Fetch current status for audit + room-release logic
    const [currentRows] = await connection.query('SELECT * FROM bookings WHERE id = ?', [id]);
    if (currentRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Booking not found' });
    }
    const oldStatus = currentRows[0].status;

    // Update booking status
    await connection.query(
      'UPDATE bookings SET status = ?, payment_status = COALESCE(?, payment_status) WHERE id = ?',
      [status, payment_status, id]
    );

    // Audit log
    await connection.query(
      'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
      [
        req.user?.id || null,
        'booking_status_update',
        'booking',
        String(id),
        JSON.stringify({ old_status: oldStatus, new_status: status, payment_status: payment_status || null }),
        req.ip || null,
      ]
    );

    // Send email if status changed to confirmed/checked_in
    if (status === 'confirmed' || status === 'checked_in') {
      const [updatedBooking] = await db.query('SELECT * FROM bookings WHERE id = ?', [id]);
      if (updatedBooking.length > 0) {
        emailService.sendStatusUpdate(updatedBooking[0]).catch(err => console.error('Status email failed:', err));
      }
    }

    // Helper to release rooms for a booking
    const releaseRooms = async (bookingId) => {
      const [booking] = await connection.query(
        'SELECT room_type_id, check_in, check_out, number_of_rooms FROM bookings WHERE id = ?',
        [bookingId]
      );
      if (booking.length > 0 && booking[0].room_type_id) {
        const { room_type_id, check_in, check_out, number_of_rooms } = booking[0];
        let cur = new Date(check_in);
        const end = new Date(check_out);
        while (cur < end) {
          const dateStr = cur.toISOString().split('T')[0];
          await connection.query(
            `UPDATE room_availability SET booked_rooms = GREATEST(booked_rooms - ?, 0)
             WHERE room_type_id = ? AND date = ?`,
            [number_of_rooms, room_type_id, dateStr]
          );
          cur.setDate(cur.getDate() + 1);
        }
      }
    };

    // Release rooms on completion or cancellation
    if (status === 'completed' || (status === 'cancelled' && oldStatus !== 'cancelled')) {
      await releaseRooms(id);
    }

    await connection.commit();

    // Return updated booking
    const [updatedRows] = await db.query(
      `SELECT b.*, rt.type_name, br.name as branch_name
       FROM bookings b
       LEFT JOIN room_types rt ON b.room_type_id = rt.id
       LEFT JOIN branches br ON rt.branch_id = br.id
       WHERE b.id = ?`,
      [id]
    );
    res.json(updatedRows[0] || { message: 'Booking updated' });
  } catch (err) {
    await connection.rollback();
    console.error('Update booking status error:', err);
    res.status(500).json({ message: 'Update failed' });
  } finally {
    connection.release();
  }
};

// ---------- Branches ----------
exports.getBranches = async (req, res) => {
  const [branches] = await db.query('SELECT * FROM branches ORDER BY id');
  res.json(branches);
};

exports.createBranch = async (req, res) => {
  const { name, slug, location, description, contact_phone, contact_email, entrance_fee } = req.body;
  const image_url = req.file ? '/uploads/' + req.file.filename : null;
  try {
    await db.query(
      'INSERT INTO branches (name, slug, location, description, contact_phone, contact_email, image_url, entrance_fee) VALUES (?,?,?,?,?,?,?,?)',
      [name, slug, location, description, contact_phone, contact_email || null, image_url, entrance_fee || 500]
    );
    res.status(201).json({ message: 'Branch created' });
  } catch (err) {
    console.error('Create branch error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.updateBranch = async (req, res) => {
  const { id } = req.params;
  const { name, slug, location, description, contact_phone, contact_email, entrance_fee } = req.body;
  const image_url = req.file ? '/uploads/' + req.file.filename : req.body.image_url;
  try {
    await db.query(
      'UPDATE branches SET name=?, slug=?, location=?, description=?, contact_phone=?, contact_email=?, image_url=?, entrance_fee=? WHERE id=?',
      [name, slug, location, description, contact_phone, contact_email, image_url, entrance_fee || 500, id]
    );
    res.json({ message: 'Branch updated' });
  } catch (err) {
    console.error('Update branch error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.deleteBranch = async (req, res) => {
  const { id } = req.params;
  await db.query('DELETE FROM branches WHERE id=?', [id]);
  res.json({ message: 'Branch deleted' });
};

// ---------- Room Types ----------
exports.getRoomTypes = async (req, res) => {
  const { branch_id } = req.query;
  let query = 'SELECT * FROM room_types';
  const params = [];
  if (branch_id) { query += ' WHERE branch_id = ?'; params.push(branch_id); }
  try {
    const [types] = await db.query(query, params);
    const result = types.map(rt => ({
      ...rt,
      image_urls: rt.image_urls ? (typeof rt.image_urls === 'string' ? JSON.parse(rt.image_urls) : rt.image_urls) : [],
    }));
    res.json(result);
  } catch (err) {
    console.error('Error fetching room types:', err);
    res.status(500).json({ message: 'Failed to load room types' });
  }
};

exports.createRoomType = async (req, res) => {
  const {
    branch_id, type_name, base_price, billing_type, max_occupancy,
    description, adult_capacity, infant_capacity, best_for, amenities
  } = req.body;

  const image_urls = req.files ? req.files.map(f => '/uploads/' + f.filename) : [];

  const validBillingTypes = ['nightly', 'monthly'];
  const safeBillingType = validBillingTypes.includes(billing_type) ? billing_type : 'nightly';

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO room_types (branch_id, type_name, base_price, billing_type, max_occupancy, description, image_urls, adult_capacity, infant_capacity, best_for)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [branch_id, type_name, base_price, safeBillingType, max_occupancy, description, JSON.stringify(image_urls), adult_capacity || 1, infant_capacity || 0, best_for || 'couple']
    );
    const roomTypeId = result.insertId;

    if (amenities && Array.isArray(amenities) && amenities.length > 0) {
      const values = amenities.map(amenityId => [roomTypeId, amenityId]);
      await connection.query('INSERT INTO room_type_amenities (room_type_id, amenity_id) VALUES ?', [values]);
    }

    await connection.commit();
    res.status(201).json({ message: 'Room type created' });
  } catch (err) {
    await connection.rollback();
    console.error('Error creating room type:', err);
    res.status(500).json({ message: 'Failed to create room type' });
  } finally {
    connection.release();
  }
};

exports.updateRoomType = async (req, res) => {
  const { id } = req.params;
  const {
    type_name, base_price, billing_type, max_occupancy, description,
    branch_id, existing_images, adult_capacity, infant_capacity, best_for,
    amenities
  } = req.body;

  let image_urls = [];
  if (existing_images) {
    image_urls = JSON.parse(existing_images);
  }
  if (req.files && req.files.length > 0) {
    const newImages = req.files.map(f => '/uploads/' + f.filename);
    image_urls = image_urls.concat(newImages);
  }

  const validBillingTypes = ['nightly', 'monthly'];
  const safeBillingType = validBillingTypes.includes(billing_type) ? billing_type : 'nightly';

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    await connection.query(
      `UPDATE room_types SET type_name=?, base_price=?, billing_type=?, max_occupancy=?, description=?, branch_id=?, image_urls=?, adult_capacity=?, infant_capacity=?, best_for=? WHERE id=?`,
      [type_name, base_price, safeBillingType, max_occupancy, description, branch_id, JSON.stringify(image_urls), adult_capacity, infant_capacity, best_for, id]
    );

    await connection.query('DELETE FROM room_type_amenities WHERE room_type_id = ?', [id]);
    if (amenities && Array.isArray(amenities) && amenities.length > 0) {
      const values = amenities.map(amenityId => [id, amenityId]);
      await connection.query('INSERT INTO room_type_amenities (room_type_id, amenity_id) VALUES ?', [values]);
    }

    await connection.commit();
    res.json({ message: 'Room type updated' });
  } catch (err) {
    await connection.rollback();
    console.error('Error updating room type:', err);
    res.status(500).json({ message: 'Failed to update room type' });
  } finally {
    connection.release();
  }
};

exports.deleteRoomType = async (req, res) => {
  const { id } = req.params;
  await db.query('DELETE FROM room_types WHERE id=?', [id]);
  res.json({ message: 'Room type deleted' });
};

// ---------- Physical Rooms ----------
exports.getRooms = async (req, res) => {
  const { room_type_id } = req.query;
  let query = 'SELECT r.*, rt.type_name FROM rooms r JOIN room_types rt ON r.room_type_id = rt.id';
  const params = [];
  if (room_type_id) { query += ' WHERE r.room_type_id = ?'; params.push(room_type_id); }
  const [rooms] = await db.query(query, params);
  res.json(rooms);
};

exports.createRoom = async (req, res) => {
  const { room_type_id, room_number } = req.body;
  let finalNumber = room_number;
  if (!finalNumber) {
    const [rows] = await db.query(
      'SELECT room_number FROM rooms WHERE room_type_id = ? ORDER BY room_number DESC LIMIT 1',
      [room_type_id]
    );
    const lastNumber = rows.length ? parseInt(rows[0].room_number) : 100;
    finalNumber = String(lastNumber + 1);
  }
  await db.query('INSERT INTO rooms (room_type_id, room_number) VALUES (?,?)', [room_type_id, finalNumber]);
  res.status(201).json({ message: 'Room created', room_number: finalNumber });
};

exports.updateRoom = async (req, res) => {
  const { id } = req.params;
  const { room_number, status } = req.body;
  try {
    await db.query('UPDATE rooms SET room_number = ?, status = ? WHERE id = ?', [room_number, status, id]);
    res.json({ message: 'Room updated' });
  } catch (err) {
    console.error('Update room error:', err);
    res.status(500).json({ message: 'Failed to update room' });
  }
};

// ---------- Availability (Bulk Range) ----------
exports.setAvailability = async (req, res) => {
  const { room_type_id, start_date, end_date, total_rooms, note } = req.body;

  if (!room_type_id || !start_date || !end_date || total_rooms === undefined) {
    return res.status(400).json({ message: 'Missing parameters' });
  }

  const connection = await db.getConnection();
  try {
    const start = new Date(start_date);
    const end = new Date(end_date);

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
      return res.status(400).json({ message: 'Invalid date range' });
    }

    let current = new Date(start);
    while (current <= end) {
      const dateStr = current.toISOString().split('T')[0];
      await connection.query(
        `INSERT INTO room_availability (room_type_id, date, total_rooms, booked_rooms, note)
         VALUES (?, ?, ?, 0, ?)
         ON DUPLICATE KEY UPDATE total_rooms = VALUES(total_rooms), note = VALUES(note)`,
        [room_type_id, dateStr, total_rooms, note || null]
      );
      current.setDate(current.getDate() + 1);
    }

    res.json({ message: 'Availability updated' });
  } catch (err) {
    console.error('Availability error:', err);
    res.status(500).json({ message: 'Failed to update availability' });
  } finally {
    connection.release();
  }
};

// ---------- Users ----------
exports.getUsers = async (req, res) => {
  const [users] = await db.query('SELECT id, full_name, email, role, branch_id, created_at FROM users');
  res.json(users);
};

exports.createUser = async (req, res) => {
  const { full_name, email, password, role, branch_id } = req.body;
  const bcrypt = require('bcryptjs');
  const password_hash = await bcrypt.hash(password, 10);
  await db.query('INSERT INTO users (full_name, email, password_hash, role, branch_id) VALUES (?,?,?,?,?)', [full_name, email, password_hash, role, branch_id || null]);
  res.status(201).json({ message: 'User created' });
};

exports.updateUser = async (req, res) => {
  const { id } = req.params;
  const { full_name, email, role, branch_id, password } = req.body;
  let query = 'UPDATE users SET full_name=?, email=?, role=?, branch_id=?';
  const params = [full_name, email, role, branch_id];
  if (password) {
    const bcrypt = require('bcryptjs');
    const password_hash = await bcrypt.hash(password, 10);
    query += ', password_hash=?';
    params.push(password_hash);
  }
  query += ' WHERE id=?';
  params.push(id);
  await db.query(query, params);
  res.json({ message: 'User updated' });
};

exports.deleteUser = async (req, res) => {
  const { id } = req.params;
  if (req.user.id == id) return res.status(400).json({ message: 'Cannot delete yourself' });
  await db.query('DELETE FROM users WHERE id=?', [id]);
  res.json({ message: 'User deleted' });
};

// ---------- Settings ----------
exports.getSettings = async (req, res) => {
  const cached = cache.get('usd_exchange_rate');
  if (cached !== null) return res.json({ usd_exchange_rate: cached });

  const [rows] = await db.query("SELECT setting_key, setting_value FROM settings WHERE setting_key = 'usd_exchange_rate'");
  const rate = rows.length ? parseFloat(rows[0].setting_value) : 55;
  cache.set('usd_exchange_rate', rate, 300); // 5 min cache
  res.json({ usd_exchange_rate: rate });
};

exports.updateSettings = async (req, res) => {
  const { usd_exchange_rate } = req.body;
  await db.query("INSERT INTO settings (setting_key, setting_value) VALUES ('usd_exchange_rate', ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)", [usd_exchange_rate]);
  cache.del('usd_exchange_rate'); // invalidate cache
  res.json({ message: 'Exchange rate updated' });
};

exports.exportBookings = async (req, res) => {
  const { status, start_date, end_date, token } = req.query;

  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  const jwt = require('jsonwebtoken');
  let user;
  try {
    user = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(403).json({ message: 'Invalid token' });
  }

  const filter = branchFilter(user);
  let query = `SELECT b.order_id, b.customer_name, b.customer_phone, b.customer_email,
               rt.type_name as room_type, br.name as branch_name,
               b.check_in, b.check_out, b.total_amount, b.payment_status, b.status, b.created_at
               FROM bookings b
               JOIN room_types rt ON b.room_type_id = rt.id
               JOIN branches br ON rt.branch_id = br.id`;
  const conditions = [];
  const params = [];

  if (filter.clause) {
    conditions.push(filter.clause.slice(6));
    params.push(...filter.params);
  }
  if (status && status !== 'all') {
    conditions.push('b.status = ?');
    params.push(status);
  }
  if (start_date) {
    conditions.push('b.created_at >= ?');
    params.push(start_date);
  }
  if (end_date) {
    conditions.push('b.created_at <= ?');
    params.push(end_date + ' 23:59:59');
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY b.created_at DESC';

  try {
    const [rows] = await db.query(query, params);

    const ExcelJS = require('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Bookings');

    sheet.columns = [
      { header: 'Order ID', key: 'order_id', width: 15 },
      { header: 'Customer Name', key: 'customer_name', width: 25 },
      { header: 'Phone', key: 'customer_phone', width: 15 },
      { header: 'Email', key: 'customer_email', width: 25 },
      { header: 'Room Type', key: 'room_type', width: 20 },
      { header: 'Branch', key: 'branch_name', width: 20 },
      { header: 'Check-in', key: 'check_in', width: 15 },
      { header: 'Check-out', key: 'check_out', width: 15 },
      { header: 'Amount', key: 'total_amount', width: 12 },
      { header: 'Payment Status', key: 'payment_status', width: 15 },
      { header: 'Booking Status', key: 'status', width: 15 },
      { header: 'Created At', key: 'created_at', width: 20 },
    ];

    rows.forEach(row => sheet.addRow(row));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=bookings.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ message: 'Export failed' });
  }
};

exports.getBookingByOrderId = async (req, res) => {
  const { orderId } = req.params;
  try {
    const [booking] = await db.query(
      `SELECT b.*,
              rt.type_name, rt.base_price, rt.billing_type,
              br.name as branch_name, br.location as branch_location,
              br.contact_phone as branch_phone
       FROM bookings b
       LEFT JOIN room_types rt ON b.room_type_id = rt.id
       LEFT JOIN branches br ON (rt.branch_id = br.id OR b.room_type_id IS NULL)
       WHERE b.order_id = ?`,
      [orderId]
    );
    if (booking.length === 0) return res.status(404).json({ message: 'Booking not found' });

    const b = booking[0];

    try {
      b.guest_details = typeof b.guest_details === 'string' ? JSON.parse(b.guest_details) : (b.guest_details || []);
    } catch {
      b.guest_details = [];
    }
    b.number_of_rooms = b.number_of_rooms || 1;

    const [activities] = await db.query(
      `SELECT ba.*, a.name as activity_name
       FROM booking_activities ba
       JOIN activities a ON ba.activity_id = a.id
       WHERE ba.booking_id = ?`,
      [b.id]
    );
    b.activities = activities;

    const [payments] = await db.query(
      'SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC LIMIT 1',
      [b.id]
    );
    b.payment = payments.length ? payments[0] : null;

    if (!b.branch_name) b.branch_name = 'N/A';
    if (!b.type_name) b.type_name = 'Entrance / Activity Only';

    res.json(b);
  } catch (err) {
    console.error('Error fetching booking by order ID:', err);
    res.status(500).json({ message: 'Failed to load booking details' });
  }
};

// Admin: full booking details by internal ID (for the details modal)
exports.getBookingDetailsAdmin = async (req, res) => {
  const { id } = req.params;
  try {
    const [booking] = await db.query(
      `SELECT b.*,
              rt.type_name, rt.base_price, rt.billing_type,
              br.name as branch_name, br.location as branch_location,
              br.contact_phone as branch_phone,
              p.code as promo_code, p.type as promo_type, p.value as promo_value
       FROM bookings b
       LEFT JOIN room_types rt ON b.room_type_id = rt.id
       LEFT JOIN branches br ON (rt.branch_id = br.id OR b.room_type_id IS NULL)
       LEFT JOIN promo_codes p ON b.promo_code_id = p.id
       WHERE b.id = ?`,
      [id]
    );
    if (booking.length === 0) return res.status(404).json({ message: 'Booking not found' });

    const b = booking[0];

    try {
      b.guest_details = typeof b.guest_details === 'string' ? JSON.parse(b.guest_details) : (b.guest_details || []);
    } catch {
      b.guest_details = [];
    }
    b.number_of_rooms = b.number_of_rooms || 1;

    // Rooms (from booking_rooms) + legacy fallback
    const [rooms] = await db.query(
      `SELECT brm.*, rt.type_name
       FROM booking_rooms brm
       LEFT JOIN room_types rt ON brm.room_type_id = rt.id
       WHERE brm.booking_id = ?`,
      [b.id]
    );
    b.rooms = rooms;
    if ((!rooms || rooms.length === 0) && b.room_type_id && b.check_in && b.check_out) {
      b.rooms = [{
        booking_id: b.id,
        room_type_id: b.room_type_id,
        room_id: null,
        guest_name: (b.guest_details && b.guest_details[0]) || b.customer_name,
        type_name: b.type_name || null,
      }];
    }

    // Activities
    const [activities] = await db.query(
      `SELECT ba.*, a.name as activity_name
       FROM booking_activities ba
       JOIN activities a ON ba.activity_id = a.id
       WHERE ba.booking_id = ?`,
      [b.id]
    );
    b.activities = activities;

    // Payments
    const [payments] = await db.query(
      'SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC',
      [b.id]
    );
    b.payments = payments;

    if (!b.branch_name) b.branch_name = 'N/A';
    if (!b.type_name) b.type_name = 'Entrance / Activity Only';

    res.json(b);
  } catch (err) {
    console.error('Error fetching booking details:', err);
    res.status(500).json({ message: 'Failed to load booking details' });
  }
};


exports.getBookingsByRoomType = async (req, res) => {
  const { room_type_id, date } = req.query;
  if (!room_type_id || !date) return res.status(400).json({ message: 'Missing parameters' });

  try {
    const [bookings] = await db.query(
      `SELECT b.*, rt.type_name, br.name as branch_name
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       WHERE b.room_type_id = ? AND ? BETWEEN b.check_in AND DATE_SUB(b.check_out, INTERVAL 1 DAY)
       AND b.status IN ('confirmed', 'checked_in')
       ORDER BY b.check_in`,
      [room_type_id, date]
    );
    res.json(bookings);
  } catch (err) {
    console.error('Error fetching bookings for room type:', err);
    res.status(500).json({ message: 'Failed to fetch bookings for room type' });
  }
};