import multer from 'multer';
import { UPLOAD_CONFIG } from '../utils/constants.js';
import { validateFile } from '../utils/file.js';

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const error = validateFile(file);
  if (error) {
    return cb(new Error(error), false);
  }
  cb(null, true);
};

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: UPLOAD_CONFIG.MAX_FILE_SIZE },
  fileFilter,
});