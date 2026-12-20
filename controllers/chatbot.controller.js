// Handles requests from the site-wide AVANT Stylist floating chatbot (supports text and optional image uploads).
// Validates the request and forwards it to the Gemini AI service.

const { isGeminiConfigured, generateChatReply } = require('../services/gemini.service');

async function chatAI(req, res) {
    try {
        const userMessage = (req.body.message || '').trim();
        const imageFile = req.file;

        if (!userMessage && !imageFile) {
            return res.status(400).json({ success: false, message: 'Message or image required' });
        }

        if (!isGeminiConfigured()) {
            console.warn('⚠ GEMINI_API_KEY missing in .env');
            return res.status(500).json({ success: false, message: 'GEMINI_API_KEY missing in .env' });
        }

        const { reply, imageUrl } = await generateChatReply({ userMessage, imageFile });
        res.json({ success: true, reply, imageUrl });
    } catch (err) {
        console.error('❌ chat-ai error:', err.message);
        res.status(500).json({ success: false, message: 'Stylist AI is unavailable right now: ' + err.message });
    }
}

module.exports = { chatAI };
