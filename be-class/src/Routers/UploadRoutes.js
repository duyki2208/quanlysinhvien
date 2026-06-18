const express = require('express');
const router = express.Router();
const { uploadMiddleware } = require('../middleware/uploadMiddleware');
const {
  uploadFile,
  uploadMultipleFiles,
  deleteFile,
} = require('../Controllers/UploadController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);
router.post('/', uploadMiddleware.single('file'), uploadFile);
router.post('/multiple', uploadMiddleware.array('files', 10), uploadMultipleFiles);
router.delete('/:publicId', deleteFile);

module.exports = router;
