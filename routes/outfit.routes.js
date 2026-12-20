// Defines API routes for the Outfit Lab: AI pairing logic and Cloudflare image generation proxy.
// Both routes use the stricter AI rate limiter to protect free-tier quotas.

const express = require('express');
const router = express.Router();
const outfitController = require('../controllers/outfit.controller');
const { aiAndShopLimiter } = require('../middleware/rateLimiter');

router.post('/generate-outfit-logic', aiAndShopLimiter, outfitController.generateOutfitLogic);
router.get('/proxy-image', aiAndShopLimiter, outfitController.proxyImage);

module.exports = router;
