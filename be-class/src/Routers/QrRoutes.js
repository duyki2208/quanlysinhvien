const express = require('express');
const qrController = require('../Controllers/QrController'); // Import the QR controller
const { authMiddleware, authAminMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);
router.post('/history', qrController.createQrHistoryHandler); // Create QR history (scan)
router.get('/history/user/:userId', qrController.getQrHistoryByUserHandler); // Get history by user
router.get('/history/class/:classId', qrController.getQrHistoryByClassHandler); // Get history by class

router.use(authAminMiddleware);
router.post('/', qrController.createQrHandler); // Create a new QR
router.get('/', qrController.getAllQrsHandler); // Get all QRs
router.get('/:id', qrController.getQrByIdHandler); // Get QR by ID
router.put('/:id', qrController.updateQrHandler); // Update QR by ID
router.delete('/:id', qrController.deleteQrHandler); // Delete QR by ID
module.exports = router;