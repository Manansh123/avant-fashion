// Defines the MongoDB schema for clothing/outfit images saved in a user's digital wardrobe.
// Stores the Cloudinary image URL, its public ID (for deletion), and owner reference.

const mongoose = require('mongoose');

const wardrobeSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    imageUrl: { type: String, required: true },
    cloudinaryId: { type: String },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.WardrobeItem || mongoose.model('WardrobeItem', wardrobeSchema);
