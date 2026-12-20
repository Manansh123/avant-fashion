// Defines the API route for the site-wide AI fashion stylist chatbot (text and optional image upload).
// Protected by the stricter AI rate limiter to preserve Gemini API quota.

const express = require('express');
const router = express.Router();
const chatbotController = require('../controllers/chatbot.controller');
const upload = require('../middleware/upload.middleware');
const { aiAndShopLimiter } = require('../middleware/rateLimiter');

router.post('/chat-ai', aiAndShopLimiter, upload.single('image'), chatbotController.chatAI);

module.exports = router;
