const express = require('express');
const router = express.Router();
const { authMiddleware, authAminMiddleware } = require('../middleware/authMiddleware');
const { uploadExcel, handleUploadError } = require('../middleware/excelUploadMiddleware');
const {
  uploadExcelGradesHandler,
  downloadSampleExcelHandler,
  getExcelTemplateHandler,
  downloadTemplateFileHandler
} = require('../Controllers/ExcelGradeController');

// Upload file Excel điểm (teacher/admin)
router.post('/upload/:classId', 
  authMiddleware, 
  authAminMiddleware, 
  uploadExcel, 
  handleUploadError,
  uploadExcelGradesHandler
);

// Tải file Excel mẫu trực tiếp (teacher/admin)
router.get('/template/:classId', 
  authMiddleware, 
  authAminMiddleware, 
  downloadSampleExcelHandler
);


// Download file template đã tạo (public)
router.get('/template/download/:fileName', downloadTemplateFileHandler);

module.exports = router;

