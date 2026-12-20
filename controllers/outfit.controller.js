// Handles Outfit Lab requests: generating styling pairings via Groq and proxying outfit images from Cloudflare AI.
// Keeps response formats identical to what the frontend Outfit Lab page expects.

const { generateOutfitPairing } = require('../services/groq.service');
const { generateOutfitImage } = require('../services/cloudflare.service');

async function generateOutfitLogic(req, res) {
    try {
        const result = await generateOutfitPairing(req.body);
        return res.json(result);
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
}

async function proxyImage(req, res) {
    const prompt = (req.query.prompt || 'fashion lookbook editorial').trim();
    const gender = req.query.gender || '';
    const mode = req.query.mode || '';

    if (!process.env.CF_TOKEN || !process.env.CF_ACCOUNT_ID) {
        console.error('❌ CF_TOKEN ya CF_ACCOUNT_ID missing hai .env mein');
        return res.status(500).json({ success: false, message: 'Cloudflare credentials missing in .env' });
    }

    try {
        const result = await generateOutfitImage({ prompt, gender, mode });
        res.setHeader('Content-Type', result.contentType);
        res.setHeader('Cache-Control', 'no-store');
        res.send(result.buffer);
    } catch (err) {
        console.error('❌ All Cloudflare attempts failed:', err.message);
        return res.status(500).json({ success: false, message: 'Image generation failed. Please retry.' });
    }
}

module.exports = {
    generateOutfitLogic,
    proxyImage
};
