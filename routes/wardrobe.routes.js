// Defines API routes for uploading, viewing, and deleting items in the Digital Wardrobe.
// Uses Multer for image uploads and auth middleware to verify the owner before deletions.

const express = require('express');
const router = express.Router();
const wardrobeController = require('../controllers/wardrobe.controller');
const upload = require('../middleware/upload.middleware');
const { attachUser, requireAuth } = require('../middleware/auth.middleware');

router.post('/upload-wardrobe', upload.single('image'), wardrobeController.uploadWardrobe);
router.get('/my-wardrobe', attachUser, wardrobeController.getMyWardrobe);
router.delete('/my-wardrobe/:id', requireAuth, wardrobeController.deleteWardrobeItem);

module.exports = router;
