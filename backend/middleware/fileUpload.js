const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadDir = 'uploads/proofs';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Sanitize filename to prevent SQL injection and other attacks
const sanitizeFilename = (filename) => {
    // Remove any path traversal characters
    let sanitized = filename.replace(/^.*[\\\/]/, '');

    // Remove special characters that might be used in SQL injection or shell attacks
    // Keep alphanumeric, dots, dashes, and underscores
    sanitized = sanitized.replace(/[^a-zA-Z0-9.\-_]/g, '_');

    return sanitized;
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const cleanName = sanitizeFilename(file.originalname);
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + cleanName);
    }
});

const fileFilter = (req, file, cb) => {
    // Allowed types: JPG, PNG
    const allowedTypes = /jpeg|jpg|png/;
    const mimetype = allowedTypes.test(file.mimetype);
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());

    if (mimetype && extname) {
        return cb(null, true);
    }

    // Reject other types with custom error
    const error = new Error('Unsupported file type. Only JPG and PNG are allowed.');
    error.code = 'UNSUPPORTED_FILE_TYPE';
    cb(error, false);
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: fileFilter
});

// Wrapper middleware to handle multer errors
const uploadMiddleware = (req, res, next) => {
    const uploadSingle = upload.single('proofFile');

    uploadSingle(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({ error: 'File too large. Maximum size is 5MB.' });
            }
            if (err.code === 'UNSUPPORTED_FILE_TYPE') {
                return res.status(415).json({ error: err.message });
            }
            return res.status(400).json({ error: err.message });
        }
        next();
    });
};

module.exports = uploadMiddleware;
