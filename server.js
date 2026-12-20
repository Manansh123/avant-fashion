// Tiny entry point for the AVANT backend server.
// Loads environment variables, connects to MongoDB, attaches middleware, mounts all API routes, serves the frontend, and starts listening.

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const connectDB = require('./config/db');
const { generalLimiter } = require('./middleware/rateLimiter');

// Route modules
const authRoutes = require('./routes/auth.routes');
const trendRoutes = require('./routes/trend.routes');
const wardrobeRoutes = require('./routes/wardrobe.routes');
const outfitRoutes = require('./routes/outfit.routes');
const shopRoutes = require('./routes/shop.routes');
const tryonRoutes = require('./routes/tryon.routes');
const chatbotRoutes = require('./routes/chatbot.routes');

const app = express();

// Trust the first proxy (e.g., Render) so rate limiting uses the real visitor IP.
app.set('trust proxy', 1);

// Connect to MongoDB
connectDB();

// Core middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'Avant')));

// Apply general rate limit (100 req / 15 min per IP) to all API routes
app.use('/api', generalLimiter);

// Mount API routes
app.use('/api', authRoutes);
app.use('/api', trendRoutes);
app.use('/api', wardrobeRoutes);
app.use('/api', outfitRoutes);
app.use('/api', shopRoutes);
app.use('/api', tryonRoutes);
app.use('/api', chatbotRoutes);

// Frontend page routes (served after /api routes so nothing shadows the API)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'Avant', 'index.html'));
});

app.get('/:page', (req, res) => {
    res.sendFile(path.join(__dirname, 'Avant', req.params.page));
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Avant running at http://localhost:${PORT}`));
