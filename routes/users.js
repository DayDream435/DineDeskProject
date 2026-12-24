// routes/users.js - admin only (the role check is in server.js)
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

router.get('/', userController.getAll);          // GET    /api/users
router.post('/', userController.create);         // POST   /api/users
router.put('/:id', userController.update);       // PUT    /api/users/:id
router.delete('/:id', userController.remove);    // DELETE /api/users/:id

module.exports = router;
