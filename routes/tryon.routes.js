// Defines the API route for the Virtual Fitting Room (accepts user photo + garment upload or saved look URL).
// Protected by the stricter rate limiter because virtual try-on uses limited Hugging Face GPU quota.

const express = require('express');
const router = express.Router();
const tryonController = require('../controllers/tryon.controller');
const upload = require('../middleware/upload.middleware');
const { aiAndShopLimiter } = require('../middleware/rateLimiter');

router.post(
    '/virtual-tryon',
    aiAndShopLimiter,
    upload.fields([
        { name: 'photo', maxCount: 1 },
        { name: 'garmentPhoto', maxCount: 1 }
    ]),
    tryonController.virtualTryon
);

module.exports = router;
