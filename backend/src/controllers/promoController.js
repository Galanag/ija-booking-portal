const db = require('../config/db');
const { validatePromoCode } = require('./bookingController');

// GET /api/promo/validate?code=...&cartTotal=...
// Public validation endpoint used by the checkout page before booking.
exports.validatePromo = async (req, res) => {
  const { code, cartTotal } = req.query;

  try {
    const promo = await validatePromoCode(code, cartTotal || 0);
    if (!promo) {
      return res.status(400).json({ valid: false, message: 'Promo code is required' });
    }
    return res.json({
      valid: true,
      id: promo.id,
      code: promo.code,
      type: promo.type,
      value: Number(promo.value),
      discountAmount: promo.discountAmount,
      message: `Promo "${promo.code}" applied`,
    });
  } catch (err) {
    return res.status(err.status || 400).json({
      valid: false,
      message: err.message || 'Invalid promo code',
    });
  }
};
