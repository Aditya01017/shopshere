// Lets a route receive one image file from a form (a "multipart" form).
// multer saves the file in backend/uploads and puts its details on req.file.
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadFolder = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadFolder, { recursive: true }); // create the folder if it is missing

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({
  dest: uploadFolder,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter(req, file, callback) {
    if (ALLOWED_TYPES.includes(file.mimetype)) {
      callback(null, true); // accept the file
    } else {
      callback(new Error('Please upload a JPG, PNG or WebP image.'));
    }
  },
});

// Use it in a route as:  uploadOneImage   (the form field must be called "image")
const uploadOneImage = upload.single('image');

module.exports = { uploadOneImage };
