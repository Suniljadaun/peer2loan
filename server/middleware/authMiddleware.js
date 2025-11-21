// server/middleware/authMiddleware.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            req.user = await User.findById(decoded.id).select('-passwordHash');
            return next();
        } catch (error) {
            console.error(error);
            return res.status(401).json({ message: 'Not authorized, token failed' });
        }
    }
    // If no token found in header
    return res.status(401).json({ message: 'Not authorized, no token' });
};

const authorize = (...roles) => {
    return (req, res, next) => {
        // support both singular `role` and array `roles` on user document
        const userRoles = [];
        if (!req.user) return res.status(401).json({ message: 'Not authorized' });
        if (req.user.role) userRoles.push(req.user.role);
        if (Array.isArray(req.user.roles)) userRoles.push(...req.user.roles);

        const allowed = roles.some(r => userRoles.includes(r));
        if (!allowed) {
            return res.status(403).json({ message: `User role(s) ${userRoles.join(',')} not authorized` });
        }
        next();
    };
};

module.exports = { protect, authorize };