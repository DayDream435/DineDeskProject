// routes/orders.js - cashier and admin (the role check is in server.js)
const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');

router.get('/', orderController.getOpen);                             // GET    /api/orders
router.get('/:id', orderController.getOne);                           // GET    /api/orders/:id
router.post('/', orderController.create);                             // POST   /api/orders
router.post('/:id/items', orderController.addItem);                   // POST   /api/orders/:id/items
router.put('/:id/items/:itemId', orderController.updateItem);         // PUT    /api/orders/:id/items/:itemId
router.delete('/:id/items/:itemId', orderController.removeItem);      // DELETE /api/orders/:id/items/:itemId
router.patch('/:id/request-bill', orderController.requestBill);       // PATCH  /api/orders/:id/request-bill
router.post('/:id/checkout', orderController.checkout);               // POST   /api/orders/:id/checkout  -> CALL sp_checkout
router.delete('/:id', orderController.cancel);                        // DELETE /api/orders/:id

module.exports = router;
