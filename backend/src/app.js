require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const logger = require('./config/logger');

const app = express();

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS - allow all origins for development (use configured origins in production)
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001,http://localhost:3002')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (process.env.NODE_ENV !== 'production') return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));

// HTTP request logging (writes to file via winston + console in dev)
app.use(morgan('combined', {
  stream: { write: (msg) => logger.info(msg.trim()) },
}));

// Global rate limiter for public API
const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,                 // 300 requests per IP per 15 min
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' }
});

// Apply stricter rate limits on sensitive endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts, please try again later.' }
});

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many payment requests, please try again later.' }
});

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many booking requests, please try again later.' }
});

const chatbotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many chat messages, please try again later.' }
});

const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many feedback submissions, please try again later.' }
});

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// Serve uploaded files statically
app.use('/uploads', express.static(uploadDir));

// API Routes
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/rooms', publicLimiter, require('./routes/rooms'));
app.use('/api/bookings', bookingLimiter, require('./routes/bookings'));
app.use('/api/food', publicLimiter, require('./routes/food'));
app.use('/api/feedback', feedbackLimiter, require('./routes/feedback'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/admin/inventory', require('./routes/inventory'));
app.use('/api/admin/export', require('./routes/export'));
app.use('/api/admin/menu', require('./routes/menu'));
app.use('/api/menu', require('./routes/publicMenu'));
app.use('/api/payment', paymentLimiter, require('./routes/payment'));
app.use('/api/activities', publicLimiter, require('./routes/activities'));
app.use('/api/packages', publicLimiter, require('./routes/packages'));
app.use('/api/chatbot', chatbotLimiter, require('./routes/chatbot'));
app.use('/api/cart', publicLimiter, require('./routes/cart'));
app.use('/api/promo', publicLimiter, require('./routes/promo'));

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});
app.use(cors());

// Global error handler - consistent JSON, no stack traces leaked
app.use((err, req, res, next) => {
  logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });

  // Handle CORS errors specifically
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Origin not allowed' });
  }

  // Handle multer/file upload errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'File too large' });
  }
  if (err.message === 'Error: Images only!' || err.message === 'Images only!') {
    return res.status(400).json({ message: 'Images only!' });
  }

  res.status(err.status || 500).json({
    message: err.expose ? err.message : 'Internal server error',
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});
