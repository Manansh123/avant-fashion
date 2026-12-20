// Handles custom trend uploads, listing/deleting saved trends, and AI-generated trend styling tips.
// Caches Groq styling tips in memory for 10 minutes so repeated clicks on the same aesthetic don't waste API quota.

const User = require('../models/User');
const Trend = require('../models/Trend');
const cache = require('../utils/cache');
const { uploadToCloudinary, deleteFromCloudinary } = require('../services/cloudinary.service');
const { generateTrendStyleTips } = require('../services/groq.service');

const TREND_TIPS_CACHE_TTL_SECONDS = 600; // 10 minutes

async function uploadTrend(req, res) {
    try {
        const { trendName, userName } = req.body;

        if (!req.file) {
            return res.status(400).json({ success: false, message: "No image uploaded" });
        }
        if (!trendName) {
            return res.status(400).json({ success: false, message: "Trend name required" });
        }

        console.log(`📸 Trend upload: "${trendName}" by ${userName || 'guest'}`);

        const cloudResult = await uploadToCloudinary(req.file.buffer, 'trends');
        console.log('✅ Cloudinary upload success:', cloudResult.secure_url);

        let savedToDb = false;
        if (userName) {
            const user = await User.findOne({ name: userName.toLowerCase() });
            if (user) {
                const trend = new Trend({
                    userId: user._id,
                    name: trendName,
                    imageUrl: cloudResult.secure_url,
                    cloudinaryId: cloudResult.public_id
                });
                await trend.save();
                savedToDb = true;
                console.log('✅ Trend saved to MongoDB for user:', userName);
            }
        }

        res.json({
            success: true,
            imageUrl: cloudResult.secure_url,
            savedToDb,
            message: savedToDb ? "Trend saved permanently!" : "Trend uploaded (guest session only)"
        });
    } catch (error) {
        console.error('❌ Trend upload error:', error);
        res.status(500).json({ success: false, message: "Upload failed: " + error.message });
    }
}

async function getMyTrends(req, res) {
    try {
        if (!req.user) {
            return res.json({ success: true, trends: [] });
        }
        const trends = await Trend.find({ userId: req.user._id }).sort({ createdAt: -1 });
        res.json({ success: true, trends });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}

async function deleteTrend(req, res) {
    try {
        const trend = await Trend.findOne({ _id: req.params.id, userId: req.user._id });
        if (!trend) {
            return res.status(404).json({ success: false, message: "Trend not found" });
        }

        await deleteFromCloudinary(trend.cloudinaryId);
        await trend.deleteOne();
        res.json({ success: true, message: "Trend deleted" });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}

async function getTrendStyleTips(req, res) {
    const { style } = req.body;
    if (!style) {
        return res.status(400).json({ success: false, message: 'style required' });
    }

    if (!process.env.GROQ_API_KEY_TRENDS) {
        console.warn('⚠ GROQ_API_KEY_TRENDS missing in .env');
        return res.status(500).json({ success: false, message: 'GROQ_API_KEY_TRENDS missing in .env' });
    }

    const cacheKey = `trend-tips:${style.toLowerCase().trim()}`;
    const cached = cache.get(cacheKey);
    if (cached) {
        console.log(`⚡ Cache hit (trend-style-tips): "${style}"`);
        return res.json(cached);
    }

    const result = await generateTrendStyleTips(style);
    if (result) {
        cache.set(cacheKey, result, TREND_TIPS_CACHE_TTL_SECONDS);
        return res.json(result);
    }

    return res.status(500).json({ success: false, message: 'All Groq models failed' });
}

module.exports = {
    uploadTrend,
    getMyTrends,
    deleteTrend,
    getTrendStyleTips
};
