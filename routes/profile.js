// routes/profile.js
const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const { requireRole } = require('../middleware/auth');

router.get('/', profileController.get);                               // GET /api/profile   (public)
router.put('/', requireRole('admin'), profileController.update);      // PUT /api/profile   admin

module.exports = router;
