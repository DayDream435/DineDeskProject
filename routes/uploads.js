// routes/uploads.js - only the admin may upload; every logged-in role may read the QR code
// requireRole runs first, so a file is never saved for someone who is not allowed.
const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');
const { requireRole, ANY } = require('../middleware/auth');
const { upload } = uploadController;

router.post('/image', requireRole('admin'), upload.single('image'), uploadController.image);   // POST   /api/uploads/image
router.get('/qr', requireRole(...ANY), uploadController.qrGet);                                // GET    /api/uploads/qr
router.post('/qr', requireRole('admin'), upload.single('image'), uploadController.qrSave);     // POST   /api/uploads/qr
router.delete('/qr', requireRole('admin'), uploadController.qrRemove);                         // DELETE /api/uploads/qr

module.exports = router;
