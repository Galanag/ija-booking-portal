const router = require('express').Router();
const roomController = require('../controllers/roomController');
const db = require('../config/db');

// Public routes
router.get('/availability', roomController.getAvailability);
router.get('/branch/:branchId', roomController.getRoomTypesByBranch);
router.get('/branches', roomController.getBranches);
router.get('/type/:id', roomController.getRoomTypeById);

router.get('/amenities', async (req, res) => {
  const [amenities] = await db.query('SELECT * FROM amenities ORDER BY name');
  res.json(amenities);
});

module.exports = router;