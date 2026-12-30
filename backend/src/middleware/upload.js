'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');

const UPLOAD_DIR = path.resolve(__dirname, '..', '..', 'uploads');
const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

/**
 * Checks the actual binary header ("magic bytes") of an uploaded image buffer
 * so renamed executables/HTML/SVG files cannot bypass MIME checks.
 */
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: "RIFF"...."WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
    return cb(new ApiError(400, 'Only JPEG, PNG, and WebP images are allowed.', null, 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
};

const multerUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
    files: 1
  }
});

/**
 * Express middleware: parses optional `image` file field, validates magic bytes,
 * writes to `uploads/<uuid>.<ext>`, and sets `req.uploadedImageUrl`.
 */
function handleHazardImageUpload(req, res, next) {
  const single = multerUpload.single('image');
  single(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            new ApiError(400, `Image size must not exceed ${env.maxUploadMb} MB.`, null, 'FILE_TOO_LARGE')
          );
        }
        return next(new ApiError(400, err.message, null, 'UPLOAD_ERROR'));
      }
      return next(err);
    }

    if (!req.file) return next();

    const detectedExt = detectImageType(req.file.buffer);
    if (!detectedExt) {
      return next(
        new ApiError(
          400,
          'Uploaded file content is not a valid JPEG, PNG, or WebP image.',
          null,
          'INVALID_IMAGE_CONTENT'
        )
      );
    }

    const filename = `${crypto.randomUUID()}.${detectedExt}`;
    const targetPath = path.join(UPLOAD_DIR, filename);

    // Defense-in-depth against path traversal
    if (path.dirname(targetPath) !== UPLOAD_DIR) {
      return next(new ApiError(400, 'Invalid upload destination.', null, 'UPLOAD_ERROR'));
    }

    fs.writeFile(targetPath, req.file.buffer, (writeErr) => {
      if (writeErr) return next(writeErr);
      req.uploadedImageUrl = `/uploads/${filename}`;
      return next();
    });
  });
}

function removeUploadedFile(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  const fullPath = path.join(UPLOAD_DIR, filename);
  if (path.dirname(fullPath) !== UPLOAD_DIR) return;
  fs.unlink(fullPath, () => {
    // Ignore missing files on cleanup
  });
}

module.exports = {
  UPLOAD_DIR,
  detectImageType,
  handleHazardImageUpload,
  removeUploadedFile
};
