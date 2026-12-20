// Limits how many requests a single IP address can make in a time window.
// Protects the server from spam and keeps free-tier AI and SerpApi quotas from running out.

const { rateLimit } = require('express-rate-limit');

// Applied to all /api routes: up to 100 requests per 15 minutes per IP.
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many requests from this IP. Please try again in a few minutes.'
    }
});

// Applied to expensive AI and shopping routes: up to 10 requests per minute per IP.
const aiAndShopLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many AI or search requests. Please wait a minute and try again.'
    }
});

module.exports = { generalLimiter, aiAndShopLimiter };
