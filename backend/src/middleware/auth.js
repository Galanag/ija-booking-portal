const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ message: 'No token provided' });

  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;   // { id, role, branch_id }
    next();
  } catch (err) {
    return res.status(403).json({ message: 'Invalid token' });
  }
};

// Optional auth: attach req.user when a valid token is present,
// but continue as a guest (no error) when it is missing/invalid.
// Used on endpoints that support both guests and logged-in users.
module.exports.optionalAuth = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return next();

  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;   // { id, role, branch_id }
  } catch (err) {
    // Invalid/expired token – treat as guest instead of failing the request
    req.user = null;
  }
  next();
};