// routes/menu.js - everyone logged in may read the menu; only the admin may change it
const express = require('express');
const router = express.Router();
const menuController = require('../controllers/menuController');
const { requireRole, ANY } = require('../middleware/auth');

router.get('/', requireRole(...ANY), menuController.getAll);                               // GET    /api/menu
router.get('/price-history', requireRole('admin'), menuController.priceHistory);           // GET    /api/menu/price-history
router.post('/', requireRole('admin'), menuController.create);                             // POST   /api/menu
router.put('/:id', requireRole('admin'), menuController.update);                           // PUT    /api/menu/:id
router.patch('/:id/availability', requireRole('admin'), menuController.setAvailability);   // PATCH  /api/menu/:id/availability
router.delete('/:id', requireRole('admin'), menuController.remove);                        // DELETE /api/menu/:id

module.exports = router;
