const db = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const emailService = require('../services/emailService');

exports.createBooking = async (req, res) => {
  const {
    customer_name,
    customer_phone,
    customer_email,
    check_in,
    check_out,
    booking_type,
    rooms,
    activities,
    total_amount: providedTotal   // optional override
  } = req.body;

  if (!customer_name || !customer_phone || !customer_email) {
    return res.status(400).json({ message: 'Customer details are required' });
  }

  const hasRooms = rooms && Array.isArray(rooms) && rooms.length > 0;
  const hasActivities = activities && Array.isArray(activities) && activities.length > 0;

  if (!hasRooms && !hasActivities) {
    return res.status(400).json({ message: 'At least one room or activity is required' });
  }

  const isEntranceOnly = !hasRooms;
  if (hasRooms && (!check_in || !check_out)) {
    return res.status(400).json({ message: 'Check-in and check-out dates are required for room bookings' });
  }

  const order_id = 'IJA-' + uuidv4().substring(0, 8).toUpperCase();
  const cancellation_pin = Math.random().toString(36).substring(2, 6).toUpperCase();

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    let total_room_cost = 0;
    const nights = hasRooms ? Math.ceil((new Date(check_out) - new Date(check_in)) / (1000 * 60 * 60 * 24)) : 0;

    if (hasRooms && nights <= 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Invalid dates' });
    }

    // 1. Validate rooms and calculate room cost
    if (hasRooms) {
      for (const room of rooms) {
        const { room_type_id, quantity = 1 } = room;
        if (!room_type_id || quantity < 1) continue;

        const [typeRows] = await connection.query(
          'SELECT base_price FROM room_types WHERE id = ? AND is_active = 1',
          [room_type_id]
        );
        if (typeRows.length === 0) {
          await connection.rollback();
          return res.status(404).json({ message: `Room type ${room_type_id} not available` });
        }

        total_room_cost += typeRows[0].base_price * nights * quantity;

        let current = new Date(check_in);
        const end = new Date(check_out);
        while (current < end) {
          const dateStr = current.toISOString().split('T')[0];
          const [availRows] = await connection.query(
            'SELECT total_rooms, booked_rooms FROM room_availability WHERE room_type_id = ? AND date = ?',
            [room_type_id, dateStr]
          );
          if (availRows.length === 0 || (availRows[0].total_rooms - availRows[0].booked_rooms) < quantity) {
            await connection.rollback();
            return res.status(400).json({ message: `Not enough rooms available for type ${room_type_id} on ${dateStr}` });
          }
          current.setDate(current.getDate() + 1);
        }
      }
    }

    // 2. Calculate activities cost (skip package items)
    let activities_cost = 0;
    if (hasActivities) {
      for (const act of activities) {
        // Skip package items
        if (act.type === 'package' || (typeof act.id === 'string' && act.id.startsWith('pkg-'))) {
          continue;
        }
        if (!act.id || !act.quantity || act.quantity < 1) continue;
        const [actRows] = await connection.query(
          'SELECT price FROM activities WHERE id = ? AND is_active = 1',
          [act.id]
        );
        if (actRows.length === 0) {
          await connection.rollback();
          return res.status(400).json({ message: `Activity ${act.id} not found` });
        }
        activities_cost += actRows[0].price * act.quantity;
      }
    }

    let finalTotal = total_room_cost + activities_cost;
    if (providedTotal !== undefined && !isNaN(providedTotal) && finalTotal === 0) {
      finalTotal = Number(providedTotal);
    }

    const guestNames = hasRooms ? rooms.flatMap(r => r.guest_names || []) : [];

    // Check if this booking includes a package item
    const isPackage = activities && activities.some(act => act.type === 'package' || (typeof act.id === 'string' && act.id.startsWith('pkg-')));

    const [insertResult] = await connection.query(
  `INSERT INTO bookings (
    order_id, room_type_id, customer_name, customer_phone, customer_email,
    check_in, check_out, total_amount, booking_type, cancellation_pin,
    guest_details, number_of_rooms, is_package
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [
    order_id,
    hasRooms ? rooms[0].room_type_id : null,
    customer_name,
    customer_phone,
    customer_email,
    hasRooms ? check_in : null,
    hasRooms ? check_out : null,
    finalTotal,
    booking_type || 'bank',
    cancellation_pin,
    JSON.stringify(guestNames),
    hasRooms ? rooms.reduce((sum, r) => sum + r.quantity, 0) : 0,
    isPackage ? 1 : 0
  ]
);
    const bookingId = insertResult.insertId;

    // Update room availability if rooms booked
    if (hasRooms) {
      for (const room of rooms) {
        let current = new Date(check_in);
        const end = new Date(check_out);
        while (current < end) {
          const dateStr = current.toISOString().split('T')[0];
          await connection.query(
            `UPDATE room_availability SET booked_rooms = booked_rooms + ?
             WHERE room_type_id = ? AND date = ? AND booked_rooms + ? <= total_rooms`,
            [room.quantity, room.room_type_id, dateStr, room.quantity]
          );
          current.setDate(current.getDate() + 1);
        }
      }
    }

    // Insert booking_activities for real activities only
    if (hasActivities) {
      for (const act of activities) {
        if (act.type === 'package' || (typeof act.id === 'string' && act.id.startsWith('pkg-'))) continue;
        if (!act.id || !act.quantity) continue;
        const [actRows] = await connection.query('SELECT price FROM activities WHERE id = ?', [act.id]);
        if (actRows.length > 0) {
          await connection.query(
            'INSERT INTO booking_activities (booking_id, activity_id, quantity, price) VALUES (?, ?, ?, ?)',
            [bookingId, act.id, act.quantity, actRows[0].price]
          );
        }
      }
    }

    await connection.commit();

    // Send confirmation email
    emailService.sendBookingConfirmation({
      order_id,
      customer_name,
      customer_email,
      check_in: hasRooms ? check_in : 'N/A',
      check_out: hasRooms ? check_out : 'N/A',
      total_amount: finalTotal,
      cancellation_pin
    }).catch(err => console.error('Email failed:', err));

    res.status(201).json({
      id: bookingId,
      order_id,
      cancellation_pin,
      total_amount: finalTotal,
      rooms: hasRooms ? rooms : [],
      activities: activities || []
    });
  } catch (err) {
    await connection.rollback();
    console.error('Booking error:', err);
    res.status(500).json({ message: 'Booking failed due to server error' });
  } finally {
    connection.release();
  }
};

exports.lookupByEmail = async (req, res) => {
  const { email } = req.query;
  if (!email) return res.status(400).json({ message: 'Email required' });
  try {
    const [bookings] = await db.query(
      `SELECT b.*, rt.type_name, br.name as branch_name
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       WHERE b.customer_email = ?
       ORDER BY b.created_at DESC`,
      [email]
    );
    res.json(bookings);
  } catch (err) {
    console.error('Lookup error:', err);
    res.status(500).json({ message: 'Error fetching bookings' });
  }
};

exports.getReceipt = async (req, res) => {
  const { orderId } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT b.*, rt.type_name, rt.base_price, rt.billing_type,
              br.name as branch_name, br.location as branch_location,
              br.contact_phone as branch_phone
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       WHERE b.order_id = ?`,
      [orderId]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Booking not found' });
    
    const booking = rows[0];

    // Parse guest details (multi-room names)
    booking.guest_details = booking.guest_details ? JSON.parse(booking.guest_details) : [];
    booking.number_of_rooms = booking.number_of_rooms || 1;

    // Fetch booking activities
    const [activities] = await db.query(
      `SELECT ba.*, a.name as activity_name
       FROM booking_activities ba
       JOIN activities a ON ba.activity_id = a.id
       WHERE ba.booking_id = ?`,
      [booking.id]
    );
    booking.activities = activities;

    // If no room (entrance-only), still show something
    if (!booking.room_type_id) {
      booking.type_name = 'Entrance / Activity Only';
      booking.branch_name = booking.branch_name || 'N/A';
    }

    res.json(booking);
  } catch (err) {
    console.error('Receipt error:', err);
    res.status(500).json({ message: 'Error' });
  }
};

exports.cancelBooking = async (req, res) => {
  const { orderId } = req.params;
  const { pin } = req.body;
  try {
    const [booking] = await db.query('SELECT * FROM bookings WHERE order_id = ?', [orderId]);
    if (booking.length === 0) return res.status(404).json({ message: 'Booking not found' });
    const b = booking[0];
    if (b.cancellation_pin !== pin) return res.status(403).json({ message: 'Invalid PIN' });
    if (b.status === 'cancelled') return res.status(400).json({ message: 'Booking already cancelled' });

    const checkInDate = b.check_in ? new Date(b.check_in) : null;
    if (checkInDate) {
      const now = new Date();
      const diffDays = Math.ceil((checkInDate - now) / (1000 * 60 * 60 * 24));
      if (diffDays < 3) {
        return res.status(400).json({ message: 'Cancellation not allowed within 3 days of check-in' });
      }
    }

    let refundAmount = 0;
    if (b.status === 'confirmed' || b.status === 'checked_in') {
      refundAmount = b.total_amount * 0.75;
    } else {
      refundAmount = b.total_amount;
    }

    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query('UPDATE bookings SET status = ?, payment_status = ? WHERE id = ?', ['cancelled', 'rejected', b.id]);

      if (b.room_type_id && b.check_in && b.check_out) {
        let current = new Date(b.check_in);
        const end = new Date(b.check_out);
        while (current < end) {
          const dateStr = current.toISOString().split('T')[0];
          await connection.query(
            'UPDATE room_availability SET booked_rooms = GREATEST(booked_rooms - 1, 0) WHERE room_type_id = ? AND date = ?',
            [b.room_type_id, dateStr]
          );
          current.setDate(current.getDate() + 1);
        }
      }

      await connection.commit();
      res.json({ message: 'Booking cancelled', refund_amount: refundAmount, penalty: b.total_amount - refundAmount });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    console.error('Cancellation error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.uploadReceipt = async (req, res) => {
  const { orderId } = req.params;
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const receipt_url = '/uploads/' + req.file.filename;
    await db.query('UPDATE bookings SET receipt_url = ? WHERE order_id = ?', [receipt_url, orderId]);
    res.json({ receipt_url });
  } catch (err) {
    res.status(500).json({ message: 'Upload failed' });
  }
};

exports.lookupByOrderId = async (req, res) => {
  const { orderId } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT b.*, rt.type_name, br.name as branch_name, br.id as branch_id
       FROM bookings b
       JOIN room_types rt ON b.room_type_id = rt.id
       JOIN branches br ON rt.branch_id = br.id
       WHERE b.order_id = ? AND b.status IN ('pending','confirmed','checked_in')`,
      [orderId]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Booking not found or not active' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
};