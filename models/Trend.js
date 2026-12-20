// Defines the MongoDB schema for custom trend images uploaded by logged-in users.
// Stores the trend name, Cloudinary image URL, and owner reference.

const mongoose = require('mongoose');

const trendSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    imageUrl: { type: String, required: true },
    cloudinaryId: { type: String },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Trend || mongoose.model('Trend', trendSchema);
