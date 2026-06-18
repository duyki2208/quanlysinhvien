const ExcelGradeService = require('../services/ExcelGradeService');
const { ApiError } = require('../middleware/catchingErrors/apiError');
const path = require('path');
const fs = require('fs').promises;

// Upload và xử lý file Excel điểm
async function uploadExcelGradesHandler(req, res) {
  try {
    const { classId } = req.params;
    
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn file Excel để upload'
      });
    }

    // Kiểm tra định dạng file
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ];
    
    if (!allowedTypes.includes(req.file.mimetype)) {
      // Xóa file đã upload
      await fs.unlink(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'File phải có định dạng Excel (.xlsx hoặc .xls)'
      });
    }

    const result = await ExcelGradeService.processExcelGrades(
      req.file.path, 
      classId, 
      req.user
    );

    // Xóa file tạm sau khi xử lý
    await fs.unlink(req.file.path);

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });

  } catch (error) {
    // Xóa file tạm nếu có lỗi
    if (req.file && req.file.path) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting temp file:', unlinkError);
      }
    }

    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Upload Excel grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi xử lý file Excel'
    });
  }
}

// Tạo và tải file Excel mẫu
async function downloadSampleExcelHandler(req, res) {
  try {
    const { classId } = req.params;

    const workbook = await ExcelGradeService.createSampleExcel(classId, req.user);

    // Tạo buffer từ workbook
    const buffer = await workbook.xlsx.writeBuffer();

    // Set headers cho download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="mau_diem_lop_${classId}.xlsx"`);
    res.setHeader('Content-Length', buffer.length);

    res.send(buffer);

  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Download sample Excel error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tạo file mẫu'
    });
  }
}

// Download file template đã tạo
async function downloadTemplateFileHandler(req, res) {
  try {
    const { fileName } = req.params;
    
    const filePath = path.join(__dirname, '../../temp', fileName);
    
    try {
      await fs.access(filePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: 'File không tồn tại hoặc đã hết hạn'
      });
    }

    // Set headers cho download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    // Đọc và gửi file
    const fileBuffer = await fs.readFile(filePath);
    res.send(fileBuffer);

    // Xóa file sau khi gửi (có thể delay một chút)
    setTimeout(async () => {
      try {
        await fs.unlink(filePath);
      } catch (error) {
        console.error('Error deleting template file:', error);
      }
    }, 1000);

  } catch (error) {
    console.error('Download template file error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tải file'
    });
  }
}

module.exports = {
  uploadExcelGradesHandler,
  downloadSampleExcelHandler,
  downloadTemplateFileHandler
};

