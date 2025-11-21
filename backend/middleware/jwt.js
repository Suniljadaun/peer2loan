const jwt = require('jsonwebtoken');
const Member = require('../models/Member');

const JWT_SECRET = process.env.JWT_SECRET || 'peer2loan-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * Generate JWT token for a member
 */
exports.generateToken = (member) => {
    return jwt.sign(
        {
            id: member._id,
            email: member.email,
            role: member.role || 'MEMBER'
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
};

/**
 * Verify JWT token
 */
exports.verifyToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        throw new Error('Invalid or expired token');
    }
};

/**
 * JWT Authentication Middleware
 */
exports.authenticate = async (req, res, next) => {
    try {
        // Check for token in Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            // Fallback to x-user-id for backward compatibility during migration
            if (req.headers['x-user-id']) {
                req.userId = req.headers['x-user-id'];
                const member = await Member.findById(req.userId);
                if (!member) {
                    return res.status(401).json({ error: 'User not found' });
                }
                req.user = member;
                return next();
            }

            return res.status(401).json({ error: 'Access denied. No token provided.' });
        }

        // Extract token
        const token = authHeader.substring(7); // Remove 'Bearer ' prefix

        // Verify token
        const decoded = jwt.verify(token, JWT_SECRET);

        // Get user from database
        const member = await Member.findById(decoded.id);
        if (!member) {
            return res.status(401).json({ error: 'User not found' });
        }

        // Attach user to request
        req.user = member;
        req.userId = member._id;

        next();
    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ error: 'Invalid token' });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token expired' });
        }
        return res.status(500).json({ error: 'Authentication failed' });
    }
};

/**
 * Role-based authorization middleware
 */
exports.authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        const userRole = req.user.role || 'MEMBER';
        if (!roles.includes(userRole)) {
            return res.status(403).json({
                error: 'Insufficient permissions',
                required: roles,
                current: userRole
            });
        }

        next();
    };
};
