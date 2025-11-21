const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { submitPayment, listPaymentsForCycle, approvePayment, rejectPayment } = require('../controllers/paymentController');
const multer = require('multer');
const path = require('path');

// simple disk storage for uploads
const uploadDir = path.resolve(__dirname, '..', 'uploads');
const storage = multer.diskStorage({
	destination: function (req, file, cb) {
		cb(null, uploadDir);
	},
	filename: function (req, file, cb) {
		const uniq = Date.now() + '-' + Math.round(Math.random() * 1e9);
		cb(null, `${uniq}-${file.originalname}`);
	}
});
const upload = multer({ storage });

// accept optional file upload named 'proof'
router.post('/', protect, upload.single('proof'), submitPayment);
router.get('/cycle/:cycleId', protect, listPaymentsForCycle);
router.put('/:paymentId/approve', protect, authorize('organizer','admin'), approvePayment);
router.put('/:paymentId/reject', protect, authorize('organizer','admin'), rejectPayment);

module.exports = router;
