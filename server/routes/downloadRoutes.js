const express = require('express');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');

// Stream a file from server/uploads with authentication
router.get('/:filename', protect, async (req, res) => {
  try {
    const uploadsDir = path.resolve(__dirname, '..', 'uploads');
    const filename = path.basename(req.params.filename);
    const filePath = path.join(uploadsDir, filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found' });
    }
    return res.sendFile(filePath);
  } catch (err) {
    console.error('download error', err);
    return res.status(500).json({ message: 'Failed to fetch file' });
  }
});

module.exports = router;
