// Handles uploading, listing, and deleting images in a user's Digital Wardrobe.
// Logged-in users get their items saved permanently in MongoDB + Cloudinary; guests get a session-only URL.

const User = require('../models/User');
const WardrobeItem = require('../models/WardrobeItem');
const { uploadToCloudinary, deleteFromCloudinary } = require('../services/cloudinary.service');

async function uploadWardrobe(req, res) {
    try {
        const { userName } = req.body;

        if (!req.file) {
            return res.status(400).json({ success: false, message: "No image uploaded" });
        }

        console.log(`👗 Wardrobe upload by ${userName || 'guest'}`);

        const cloudResult = await uploadToCloudinary(req.file.buffer, 'wardrobe');
        console.log('✅ Cloudinary wardrobe upload:', cloudResult.secure_url);

        let savedToDb = false;
        let itemId = null;

        if (userName) {
            const user = await User.findOne({ name: userName.toLowerCase() });
            if (user) {
                const item = new WardrobeItem({
                    userId: user._id,
                    imageUrl: cloudResult.secure_url,
                    cloudinaryId: cloudResult.public_id
                });
                await item.save();
                savedToDb = true;
                itemId = item._id;
                console.log('✅ Wardrobe item saved to MongoDB');
            }
        }

        res.json({
            success: true,
            imageUrl: cloudResult.secure_url,
            itemId,
            savedToDb,
            timestamp: new Date().toLocaleString('en-GB', {
                day: 'numeric', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            })
        });
    } catch (error) {
        console.error('❌ Wardrobe upload error:', error);
        res.status(500).json({ success: false, message: "Upload failed: " + error.message });
    }
}

async function getMyWardrobe(req, res) {
    try {
        if (!req.user) {
            return res.json({ success: true, items: [] });
        }
        const items = await WardrobeItem.find({ userId: req.user._id }).sort({ createdAt: -1 });
        res.json({ success: true, items });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}

async function deleteWardrobeItem(req, res) {
    try {
        const item = await WardrobeItem.findOne({ _id: req.params.id, userId: req.user._id });
        if (!item) {
            return res.status(404).json({ success: false, message: "Item not found" });
        }

        await deleteFromCloudinary(item.cloudinaryId);
        await item.deleteOne();
        res.json({ success: true, message: "Item deleted" });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}

module.exports = {
    uploadWardrobe,
    getMyWardrobe,
    deleteWardrobeItem
};
