// Simple in-memory cache with automatic expiration (TTL = Time To Live).
// Saves repeated API responses (like shopping searches and trend tips) in RAM so we don't waste API quota.

const NodeCache = require('node-cache');

// Default TTL is 10 minutes (600 seconds); expired keys are cleaned up every 2 minutes.
const cache = new NodeCache({ stdTTL: 600, checkperiod: 120 });

module.exports = {
    get: (key) => cache.get(key),
    set: (key, value, ttlSeconds = 600) => cache.set(key, value, ttlSeconds),
    del: (key) => cache.del(key)
};
