// Uploads a product photo to Cloudinary (an image hosting service) and returns its public URL.
const fs = require('fs');
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// `file` comes from multer (see middleware/upload.js). multer saved it in backend/uploads first.
async function uploadImage(file) {
  try {
    const result = await cloudinary.uploader.upload(file.path, { folder: 'shopshere/products' });
    return result.secure_url; // e.g. https://res.cloudinary.com/.../hoodie.jpg
  } finally {
    // Whether the upload worked or not, delete the temporary copy on our server.
    fs.rm(file.path, { force: true }, () => {});
  }
}

module.exports = uploadImage;
