const db = require('../config/db');

exports.getAvailability = async (req, res) => {
  const { room_type_id, checkIn, checkOut } = req.query;
  if (!room_type_id || !checkIn || !checkOut) {
    return res.status(400).json({ message: 'Missing parameters' });
  }
  try {
    const [rooms] = await db.query(
      `SELECT ra.date, ra.total_rooms, ra.booked_rooms
       FROM room_availability ra
       WHERE ra.room_type_id = ? AND ra.date >= ? AND ra.date < ?
       ORDER BY ra.date`,
      [room_type_id, checkIn, checkOut]
    );
    const unavailable = rooms.some(r => (r.total_rooms - r.booked_rooms) <= 0);
    res.json({ available: !unavailable, details: rooms });
  } catch (err) {
    res.status(500).json({ message: 'Error checking availability' });
  }
};

exports.getRoomTypesByBranch = async (req, res) => {
  const { branchId } = req.params;
  try {
    const [types] = await db.query(
      'SELECT * FROM room_types WHERE branch_id = ? AND is_active = 1',
      [branchId]
    );
    const result = types.map(rt => ({
      ...rt,
      image_urls: rt.image_urls ? (typeof rt.image_urls === 'string' ? JSON.parse(rt.image_urls) : rt.image_urls) : [],
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getBranches = async (req, res) => {
  try {
    const [branches] = await db.query('SELECT * FROM branches WHERE is_active = 1');
    res.json(branches);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching branches' });
  }
};

exports.getRoomTypeById = async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM room_types WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Room type not found' });
    const roomType = rows[0];
    roomType.image_urls = roomType.image_urls ? (typeof roomType.image_urls === 'string' ? JSON.parse(roomType.image_urls) : roomType.image_urls) : [];
    // Fetch amenities
    const [amenities] = await db.query(
      `SELECT a.id, a.name, a.icon_class FROM amenities a
       JOIN room_type_amenities rta ON a.id = rta.amenity_id
       WHERE rta.room_type_id = ?`,
      [id]
    );
    roomType.amenities = amenities;
    res.json(roomType);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};