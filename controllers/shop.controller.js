// Handles Shop the Look price comparison requests by calling SerpApi and caching results for 10 minutes.
// Caching prevents repeated searches for the same item from burning through SerpApi quota.

const cache = require('../utils/cache');
const { compareProductsAcrossSites } = require('../services/serpapi.service');

const SHOP_CACHE_TTL_SECONDS = 600; // 10 minutes

async function compareShop(req, res) {
    const query = (req.query.q || '').trim();
    if (!query) {
        return res.status(400).json({ success: false, message: 'q required' });
    }

    if (!process.env.SERPAPI_KEY) {
        console.warn('⚠ SERPAPI_KEY missing in .env');
        return res.status(500).json({ success: false, message: 'SERPAPI_KEY missing in .env' });
    }

    const cacheKey = `shop:${query.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) {
        console.log(`⚡ Cache hit (shop-compare): "${query}"`);
        return res.json(cached);
    }

    try {
        const results = await compareProductsAcrossSites(query);
        const payload = { success: true, query, results };
        cache.set(cacheKey, payload, SHOP_CACHE_TTL_SECONDS);
        return res.json(payload);
    } catch (err) {
        console.error('❌ shop-compare failed:', err.message);
        return res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = { compareShop };
