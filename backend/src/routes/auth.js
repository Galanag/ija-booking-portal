const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { loginValidator } = require('../middleware/validators');
const auth = require('../middleware/auth');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 20,                    // 20 attempts per IP
  message: { message: 'Too many login attempts, please try again later.' }
});

router.post('/login', loginLimiter, loginValidator, authController.login);

// 2FA Management (authenticated admin routes)
router.get('/2fa/status', auth, authController.get2FAStatus);
router.post('/2fa/setup', auth, authController.setup2FA);
router.post('/2fa/verify', auth, authController.verify2FA);
router.post('/2fa/disable', auth, authController.disable2FA);

module.exports = router;
