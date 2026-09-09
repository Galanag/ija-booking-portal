const db = require('../config/db');

// Audit log middleware - records admin state-changing actions
const auditLog = (action, entityType) => {
  return async (req, res, next) => {
    await res.on('finish', async () => {
      try {
        if (res.statusCode >= 400) return; // Only log successful actions
        if (!req.user) return;

        await db.query(
          'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
          [
            req.user.id,
            action,
            entityType,
            req.params.id || null,
            JSON.stringify({ method: req.method, body: req.body || null }),
            req.headers['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress || null,
          ]
        );
      } catch (err) {
        console.error('Audit log error:', err);
      }
    });
    next();
  };
};

// GET /api/admin/audit-logs – view audit logs
const listAuditLogs = async (req, res) => {
  const { limit = 50, offset = 0 } = req.query;
  try {
    const [logs] = await db.query(
      `SELECT al.*, u.full_name, u.email
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ORDER BY al.created_at DESC
       LIMIT ? OFFSET ?`,
      [parseInt(limit), parseInt(offset)]
    );
    res.json(logs);
  } catch (err) {
    console.error('List audit logs error:', err);
    res.status(500).json({ message: 'Failed to fetch audit logs' });
  }
};

module.exports = { auditLog, listAuditLogs };