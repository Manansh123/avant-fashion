// Defines API routes for custom trend uploads, listing/deleting saved trends, and AI-generated trend styling tips.
// Applies the stricter AI rate limiter only to the Groq-powered style tips endpoint.

const express = require('express');
const router = express.Router();
const trendController = require('../controllers/trend.controller');
const upload = require('../middleware/upload.middleware');
const { attachUser, requireAuth } = require('../middleware/auth.middleware');
const { aiAndShopLimiter } = require('../middleware/rateLimiter');

router.post('/upload-trend', upload.single('image'), trendController.uploadTrend);
router.get('/my-trends', attachUser, trendController.getMyTrends);
router.delete('/my-trends/:id', requireAuth, trendController.deleteTrend);
router.post('/trend-style-tips', aiAndShopLimiter, trendController.getTrendStyleTips);

module.exports = router;
