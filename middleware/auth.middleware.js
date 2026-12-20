// Checks the `x-username` request header to identify the logged-in user (matching the existing frontend behavior).
// `attachUser` allows guests to continue; `requireAuth` blocks unauthenticated requests (used by delete routes).

const User = require('../models/User');

async function attachUser(req, res, next) {
    try {
        const userName = req.headers['x-username'];
        if (!userName) {
            req.user = null;
            return next();
        }
        const user = await User.findOne({ name: userName.toLowerCase() });
        req.user = user || null;
        next();
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}

async function requireAuth(req, res, next) {
    try {
        const userName = req.headers['x-username'];
        if (!userName) {
            return res.status(401).json({ success: false, message: "Not logged in" });
        }
        const user = await User.findOne({ name: userName.toLowerCase() });
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        req.user = user;
        next();
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}

module.exports = { attachUser, requireAuth };
