// routes/tables.js - the cashier reads the table grid; only the admin changes tables
const express = require('express');
const router = express.Router();
const tableController = require('../controllers/tableController');
const { requireRole } = require('../middleware/auth');

router.get('/', requireRole('admin', 'cashier'), tableController.getAll);   // GET    /api/tables
router.post('/', requireRole('admin'), tableController.create);             // POST   /api/tables
router.put('/:id', requireRole('admin'), tableController.update);           // PUT    /api/tables/:id
router.delete('/:id', requireRole('admin'), tableController.remove);        // DELETE /api/tables/:id

module.exports = router;
