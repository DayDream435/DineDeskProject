// routes/auth.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.post('/login', authController.login);     // POST /api/auth/login
router.post('/logout', authController.logout);   // POST /api/auth/logout
router.get('/me', authController.me);            // GET  /api/auth/me

module.exports = router;
