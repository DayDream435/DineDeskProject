// controllers/uploadController.js - image uploads with multer (admin only)
// multer reads the file from the form and saves it in uploads/. No database change.
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(DIR, { recursive: true });

// Allowed image types and the file ending we save them with. SVG is left out on purpose: it can hold scripts.
const TYPES = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp' };

exports.upload = multer({
  storage: multer.diskStorage({
    destination: DIR,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + TYPES[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },                         // 2 MB per image
  fileFilter: (req, file, cb) => cb(null, file.mimetype in TYPES), // anything else is skipped (req.file stays empty)
});

// POST /api/uploads/image   form field "image"  ->  { url }   (menu photos, restaurant logo)
exports.image = (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Use a PNG, JPG, GIF or WEBP image' });
  res.json({ message: 'Image uploaded', url: '/uploads/' + req.file.filename });
};

// The payment QR code is one file named payment-qr-....  Uploading a new one deletes the old one.
// (A new name every time, so the browser never shows an old cached QR.)
const qrFiles = () => fs.readdirSync(DIR).filter((n) => n.startsWith('payment-qr-'));

// GET /api/uploads/qr   (any logged-in role: the cashier shows it at checkout)
exports.qrGet = (req, res) => {
  const name = qrFiles()[0];
  res.json({ url: name ? '/uploads/' + name : null });
};

// POST /api/uploads/qr   form field "image"   (admin)
exports.qrSave = (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Use a PNG, JPG, GIF or WEBP image' });
  qrFiles().forEach((n) => fs.unlinkSync(path.join(DIR, n)));
  const name = 'payment-qr-' + req.file.filename;
  fs.renameSync(req.file.path, path.join(DIR, name));
  res.json({ message: 'QR code saved', url: '/uploads/' + name });
};

// DELETE /api/uploads/qr   (admin)
exports.qrRemove = (req, res) => {
  qrFiles().forEach((n) => fs.unlinkSync(path.join(DIR, n)));
  res.json({ message: 'QR code removed', url: null });
};
