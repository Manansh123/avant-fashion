// Configures Multer to hold uploaded images temporarily in memory (RAM) before sending them to Cloudinary or AI APIs.
// Rejects non-image files and caps each upload at 10MB.

const multer = require('multer');

const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) cb(null, true);
        else cb(new Error('Only image files allowed'), false);
    }
});

module.exports = upload;
