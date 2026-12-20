// Defines the API route for Shop the Look price/rating comparison across Indian e-commerce stores.
// Uses the stricter rate limiter so repeated queries don't drain SerpApi quota.

const express = require('express');
const router = express.Router();
const shopController = require('../controllers/shop.controller');
const { aiAndShopLimiter } = require('../middleware/rateLimiter');

router.get('/shop-compare', aiAndShopLimiter, shopController.compareShop);

module.exports = router;
