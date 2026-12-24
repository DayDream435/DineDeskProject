// routes/reports.js - admin only (the role check is in server.js)
const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');

router.get('/sales', reportController.sales);         // GET /api/reports/sales?day=YYYY-MM-DD  -> CALL sp_sales_summary
router.get('/payments', reportController.payments);   // GET /api/reports/payments

module.exports = router;
