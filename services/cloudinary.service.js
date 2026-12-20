// Handles all image uploads and deletions with Cloudinary (our cloud media storage).
// Converts an in-memory image buffer into a stream so we never have to save temp files to disk.

const cloudinary = require('cloudinary').v2;
const { Readable } = require('stream');

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

function uploadToCloudinary(buffer, folder) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: `avant/${folder}`, resource_type: 'image' },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );
        const readable = new Readable();
        readable.push(buffer);
        readable.push(null);
        readable.pipe(stream);
    });
}

async function deleteFromCloudinary(publicId) {
    if (!publicId) return null;
    return cloudinary.uploader.destroy(publicId);
}

module.exports = {
    cloudinary,
    uploadToCloudinary,
    deleteFromCloudinary
};
