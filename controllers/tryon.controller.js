// Handles Virtual Fitting Room requests by validating uploaded photos and delegating to the try-on service.
// Accepts either an uploaded garment image or a Cloudinary URL from the user's saved wardrobe.

const { fetchImageBuffer, runVirtualTryOn } = require('../services/tryon.service');

async function virtualTryon(req, res) {
    try {
        const photoFile = req.files?.photo?.[0];
        const garmentUploadFile = req.files?.garmentPhoto?.[0];
        const lookImageUrl = (req.body.lookImageUrl || '').trim();

        if (!photoFile || (!garmentUploadFile && !lookImageUrl)) {
            return res.status(400).json({
                success: false,
                message: 'Your photo and a garment (upload or saved look) are required.'
            });
        }

        let garmentBuffer;
        let garmentMime;
        if (garmentUploadFile) {
            garmentBuffer = garmentUploadFile.buffer;
            garmentMime = garmentUploadFile.mimetype;
        } else {
            garmentBuffer = await fetchImageBuffer(lookImageUrl);
            garmentMime = lookImageUrl.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
        }

        const imageUrl = await runVirtualTryOn({
            photoBuffer: photoFile.buffer,
            garmentBuffer,
            garmentMime
        });

        res.json({ success: true, imageUrl });
    } catch (err) {
        console.error('❌ virtual-tryon error:', err.message);
        console.error('❌ Full error object:', JSON.stringify(err, Object.getOwnPropertyNames(err)));
        res.status(500).json({ success: false, message: 'Virtual try-on failed: ' + err.message });
    }
}

module.exports = { virtualTryon };
