const GradeService = require('../services/GradeService');
const { ApiError } = require('../middleware/catchingErrors/apiError');
const Grade = require('../Model/Grade');

// Tạo điểm mới cho học sinh
async function createGradeHandler(req, res) {
  try {
    const result = await GradeService.createGrade(req.body, req.user);
    res.status(201).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Create grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tạo điểm'
    });
  }
}

// Lấy danh sách điểm của học sinh trong lớp
async function getStudentGradesHandler(req, res) {
  try {
    const { classId, studentId } = req.params;
    
    // Nếu là student, chỉ cho phép xem điểm của mình
    if (req.user.role === 'student') {
      const userId = req.user._id || req.user.id;
      if (studentId !== userId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Bạn chỉ có thể xem điểm của mình'
        });
      }
    }
    
    const result = await GradeService.getStudentGrades(classId, studentId, req.user);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Get student grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách điểm học sinh'
    });
  }
}

// Lấy tất cả điểm trong lớp (chỉ teacher/admin)
async function getClassGradesHandler(req, res) {
  try {
    const { classId } = req.params;
    const filter = req.query;
    const result = await GradeService.getClassGrades(classId, req.user, filter);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Get class grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách điểm lớp'
    });
  }
}

// Cập nhật điểm
async function updateGradeHandler(req, res) {
  try {
    const { gradeId } = req.params;
    const updateData = req.body;
    const result = await GradeService.updateGrade(gradeId, updateData, req.user);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Update grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi cập nhật điểm'
    });
  }
}

// Xóa điểm
async function deleteGradeHandler(req, res) {
  try {
    const { classId, gradeId } = req.params;
    const result = await GradeService.deleteGrade(gradeId, req.user);
    res.status(200).json({
      success: true,
      message: result.message
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Delete grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi xóa điểm'
    });
  }
}

// Lấy thống kê điểm của lớp
async function getClassGradeStatisticsHandler(req, res) {
  try {
    const { classId } = req.params;
    const result = await GradeService.getClassGradeStatistics(classId, req.user);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Get class grade statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy thống kê điểm'
    });
  }
}

// Lấy điểm của học sinh trong tất cả lớp (cho học sinh)
async function getMyGradesHandler(req, res) {
  try {
    const studentId = req.user._id || req.user.id;
    const { classId } = req.params;
    
    if (!classId) {
      return res.status(400).json({
        success: false,
        message: 'ID lớp học là bắt buộc'
      });
    }

    const result = await GradeService.getStudentGrades(classId, studentId, req.user);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Get my grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy điểm của tôi'
    });
  }
}

// Tạo hoặc cập nhật điểm cho học sinh (upsert)
async function upsertGradeHandler(req, res) {
  try {
    const { classId } = req.params;
    const { studentId } = req.body;
    const gradeData = { ...req.body, classId };
    
    const existingGrade = await Grade.findOne({ classId, studentId });
    
    if (existingGrade) {
      // Cập nhật điểm hiện có
      const result = await GradeService.updateGrade(gradeData, req.user);
      res.status(200).json({
        success: true,
        message: 'Cập nhật điểm thành công',
        data: result.data
      });
    } else {
      // Tạo điểm mới
      const result = await GradeService.createGrade(gradeData, req.user);
      res.status(201).json({
        success: true,
        message: 'Tạo điểm thành công',
        data: result.data
      });
    }
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Upsert grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tạo/cập nhật điểm'
    });
  }
}

// Tính điểm tổng kết cho 1 học sinh
async function calculateSingleStudentGradeHandler(req, res) {
  try {
    const { classId, studentId } = req.params;
    const result = await GradeService.calculateSingleStudentGrade(classId, studentId, req.user);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Calculate single student grade error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tính điểm tổng kết học sinh'
    });
  }
}

// Tính điểm tổng kết cho cả lớp
async function calculateClassGradesHandler(req, res) {
  try {
    const { classId } = req.params;
    const result = await GradeService.calculateClassGrades(classId, req.user);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Calculate class grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tính điểm tổng kết lớp'
    });
  }
}

// Tạo điểm cho nhiều học sinh cùng lúc
async function createMultipleGradesHandler(req, res) {
  try {
    const { classId } = req.params;
    const { students } = req.body;
    
    // Validate input
    if (!students || !Array.isArray(students) || students.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Danh sách học sinh không được để trống'
      });
    }

    if (students.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Không thể tạo điểm cho quá 100 học sinh cùng lúc'
      });
    }

    const result = await GradeService.createMultipleGrades(classId, students, req.user);
    res.status(201).json({
      success: true,
      message: result.message,
      data: result.data
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Create multiple grades error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tạo điểm cho nhiều học sinh'
    });
  }
}

// Xuất file Excel điểm lớp
async function exportClassGradesHandler(req, res) {
  try {
    const { classId } = req.params;
    const path = require('path');
    const fs = require('fs');
    
    if (!classId) {
      return res.status(400).json({
        success: false,
        message: 'ID lớp học là bắt buộc'
      });
    }

    const result = await GradeService.exportClassGradesExcel(classId, req.user);
    const { filepath, filename } = result.data;

    // Set response headers
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.setHeader('Cache-Control', 'no-cache');

    // Create read stream
    const fileStream = fs.createReadStream(filepath);

    // Pipe file to response
    fileStream.pipe(res);

    // Delete temp file after streaming
    fileStream.on('end', () => {
      try {
        fs.unlinkSync(filepath);
      } catch (error) {
        console.error('Error deleting temp file:', error);
      }
    });

    // Handle stream errors
    fileStream.on('error', (error) => {
      console.error('Stream error:', error);
      try {
        fs.unlinkSync(filepath);
      } catch (unlinkError) {
        console.error('Error deleting temp file:', unlinkError);
      }
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: 'Lỗi khi stream file'
        });
      }
    });

  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    console.error('Export class grades error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: 'Lỗi server khi xuất file Excel điểm'
      });
    }
  }
}

module.exports = {
  createGradeHandler,
  getStudentGradesHandler,
  getClassGradesHandler,
  updateGradeHandler,
  deleteGradeHandler,
  getClassGradeStatisticsHandler,
  getMyGradesHandler,
  upsertGradeHandler,
  calculateSingleStudentGradeHandler,
  calculateClassGradesHandler,
  createMultipleGradesHandler,
  exportClassGradesHandler
};
