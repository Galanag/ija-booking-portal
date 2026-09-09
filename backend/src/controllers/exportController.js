const db = require('../config/db');

// Helper: build booking query with filters
function buildBookingQuery(user, filters) {
  const { status, start_date, end_date, search } = filters;
  let query = `SELECT b.order_id, b.customer_name, b.customer_phone, b.customer_email,
               rt.type_name as room_type, br.name as branch_name,
               b.check_in, b.check_out, b.total_amount, b.discount_amount,
               b.payment_status, b.status, b.created_at,
               b.is_package, b.room_type_id
               FROM bookings b
               LEFT JOIN room_types rt ON b.room_type_id = rt.id
               LEFT JOIN branches br ON rt.branch_id = br.id`;
  const conditions = [];
  const params = [];

  const adminRoles = ['super_admin', 'head_office'];
  if (!adminRoles.includes(user.role) && user.branch_id) {
    conditions.push('br.id = ?');
    params.push(user.branch_id);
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
  if (search) {
    conditions.push('(b.customer_name LIKE ? OR b.customer_email LIKE ? OR b.order_id LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' ORDER BY b.created_at DESC';
  return { query, params };
}

// GET /api/admin/export/bookings – Excel export of bookings
exports.exportBookings = async (req, res) => {
  const user = req.user;
  const { status, start_date, end_date, search } = req.query;
  const { query, params } = buildBookingQuery(user, { status, start_date, end_date, search });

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
      { header: 'Product Type', key: 'product_type', width: 15 },
      { header: 'Branch', key: 'branch_name', width: 20 },
      { header: 'Check-in', key: 'check_in', width: 15 },
      { header: 'Check-out', key: 'check_out', width: 15 },
      { header: 'Total', key: 'total_amount', width: 12 },
      { header: 'Discount', key: 'discount_amount', width: 12 },
      { header: 'Payment Status', key: 'payment_status', width: 15 },
      { header: 'Booking Status', key: 'status', width: 15 },
      { header: 'Created At', key: 'created_at', width: 20 },
    ];

    rows.forEach(row => {
      sheet.addRow({
        ...row,
        product_type: row.is_package ? 'Package' : (row.room_type_id ? 'Room' : 'Activity/Entrance'),
        check_in: row.check_in ? new Date(row.check_in).toLocaleDateString() : 'N/A',
        check_out: row.check_out ? new Date(row.check_out).toLocaleDateString() : 'N/A',
        created_at: row.created_at ? new Date(row.created_at).toLocaleString() : '',
        discount_amount: row.discount_amount || 0,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=bookings.xlsx');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export bookings error:', err);
    res.status(500).json({ message: 'Export failed' });
  }
};

// GET /api/admin/export/revenue – Excel revenue breakdown
exports.exportRevenue = async (req, res) => {
  const user = req.user;
  const { start_date, end_date, groupBy = 'month' } = req.query;

  try {
    const adminRoles = ['super_admin', 'head_office'];
    const branchClause = (!adminRoles.includes(user.role) && user.branch_id) ? 'AND br.id = ?' : '';
    const branchParam = (!adminRoles.includes(user.role) && user.branch_id) ? [user.branch_id] : [];

    let groupCol, groupLabel;
    if (groupBy === 'product') {
      groupCol = `CASE WHEN b.is_package = 1 THEN 'Package' WHEN b.room_type_id IS NOT NULL THEN 'Room' ELSE 'Activity/Entrance' END`;
      groupLabel = 'Product Type';
    } else {
      groupCol = "DATE_FORMAT(b.created_at, '%Y-%m')";
      groupLabel = 'Month';
    }

    const [rows] = await db.query(
      `SELECT ${groupCol} as group_key,
              COUNT(*) as bookings,
              COALESCE(SUM(b.total_amount), 0) as revenue,
              COALESCE(AVG(b.total_amount), 0) as avg_order
       FROM bookings b
       LEFT JOIN room_types rt ON b.room_type_id = rt.id
       LEFT JOIN branches br ON rt.branch_id = br.id
       WHERE b.payment_status = 'paid'
         ${start_date ? 'AND b.created_at >= ?' : ''}
         ${end_date ? 'AND b.created_at <= ?' : ''}
         ${branchClause}
       GROUP BY group_key
       ORDER BY group_key ASC`,
      [
        ...(start_date ? [start_date] : []),
        ...(end_date ? [end_date + ' 23:59:59'] : []),
        ...branchParam,
      ]
    );

    const ExcelJS = require('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Revenue');

    sheet.columns = [
      { header: groupLabel, key: 'group_key', width: 20 },
      { header: 'Bookings', key: 'bookings', width: 12 },
      { header: 'Revenue', key: 'revenue', width: 15 },
      { header: 'Avg Order', key: 'avg_order', width: 15 },
    ];

    rows.forEach(r => sheet.addRow({
      group_key: r.group_key,
      bookings: r.bookings,
      revenue: Number(r.revenue),
      avg_order: Math.round(Number(r.avg_order) * 100) / 100,
    }));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=revenue.xlsx');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export revenue error:', err);
    res.status(500).json({ message: 'Export failed' });
  }
};

