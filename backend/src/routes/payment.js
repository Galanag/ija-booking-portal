const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const paymentController = require('../controllers/paymentController');

// Stricter limiter for payment initiation endpoints
const payLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many payment requests, please try again later.' }
});

router.post('/initiate', payLimiter, paymentController.initiatePayment);
router.post('/initiate/telebirr', payLimiter, paymentController.initiateTelebirr);
router.get('/verify', paymentController.verifyPayment);

module.exports = router;
