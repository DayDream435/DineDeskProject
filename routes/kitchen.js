// routes/kitchen.js - kitchen and admin (the role check is in server.js)
const express = require('express');
const router = express.Router();
const kitchenController = require('../controllers/kitchenController');

router.get('/queue', kitchenController.queue);                 // GET   /api/kitchen/queue
router.patch('/items/:id/advance', kitchenController.advance); // PATCH /api/kitchen/items/:id/advance

module.exports = router;
