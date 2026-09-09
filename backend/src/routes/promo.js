const router = require('express').Router();
const promoController = require('../controllers/promoController');
const { validatePromoValidator } = require('../middleware/validators');

// Public validation (no auth) – used by the checkout page before booking
router.get('/validate', validatePromoValidator, promoController.validatePromo);

module.exports = router;
