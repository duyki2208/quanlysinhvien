const { ApiError } = require('./catchingErrors/apiError');
const { helper } = require('../utils/fun');

// Validation middleware cho admin tạo lớp
const validateCreateClassByAdmin = (req, res, next) => {
  try {
    const { name, teacherId, description, code, academicCredit } = req.body;

    // Validate required fields
    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new ApiError(400, 'Tên lớp học là bắt buộc và phải là chuỗi không rỗng');
    }

    if (!teacherId) {
      throw new ApiError(400, 'ID giáo viên là bắt buộc và phải là ObjectId hợp lệ');
    }

    // Validate optional fields
    if (description && typeof description !== 'string') {
      throw new ApiError(400, 'Mô tả lớp học phải là chuỗi');
    }

    if (code && (typeof code !== 'string' || code.trim().length < 3)) {
      throw new ApiError(400, 'Mã lớp học phải là chuỗi có ít nhất 3 ký tự');
    }

    if (!academicCredit || academicCredit < 0) {
      throw new ApiError(400, 'Số tín chỉ học phần sai không hợp lệ');
    }

    // Validate name length
    if (name.trim().length < 2 || name.trim().length > 100) {
      throw new ApiError(400, 'Tên lớp học phải có từ 2 đến 100 ký tự');
    }

    req.body.name = name.trim();
    req.body.description = description ? description.trim() : '';
    req.body.code = code ? code.trim() : undefined;
    req.body.academicCredit = academicCredit;

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho thêm giáo viên vào lớp
const validateAddTeacherToClass = (req, res, next) => {
  try {
    const { teacherId } = req.body;
    const { classId } = req.params;

    if (!teacherId) {
      throw new ApiError(400, 'ID giáo viên là bắt buộc và phải là ObjectId hợp lệ');
    }

    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho thêm học sinh vào lớp
const validateAddStudentToClass = (req, res, next) => {
  try {
    const { studentId } = req.body;
    const { classId } = req.params;

    if (!studentId ) {
      throw new ApiError(400, 'ID học sinh là bắt buộc và phải là ObjectId hợp lệ');
    }

    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho thêm nhiều học sinh vào lớp
const validateAddMultipleStudentsToClass = (req, res, next) => {
  try {
    const { studentIds } = req.body;
    const { classId } = req.params;

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      throw new ApiError(400, 'Danh sách ID học sinh phải là mảng không rỗng');
    }

    if (studentIds.length > 50) {
      throw new ApiError(400, 'Không thể thêm quá 50 học sinh cùng lúc');
    }


    // Check for duplicate IDs
    const uniqueIds = [...new Set(studentIds)];
    if (uniqueIds.length !== studentIds.length) {
      throw new ApiError(400, 'Danh sách ID học sinh có trùng lặp');
    }

    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho xóa học sinh khỏi lớp
const validateRemoveStudentFromClass = (req, res, next) => {
  try {
    const { classId, studentId } = req.params;

    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!studentId) {
      throw new ApiError(400, 'ID học sinh không hợp lệ');
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho pagination
const validatePagination = (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);

    if (isNaN(pageNum) || pageNum < 1) {
      throw new ApiError(400, 'Số trang phải là số nguyên dương');
    }

    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      throw new ApiError(400, 'Số lượng mỗi trang phải từ 1 đến 100');
    }

    // Update query with validated values
    req.query.page = pageNum;
    req.query.limit = limitNum;

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho điểm danh thủ công của giáo viên
const validateManualAttendanceByTeacher = (req, res, next) => {
  try {
    const { attendanceData } = req.body;
    const { classId } = req.params;

    if (!classId) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!attendanceData || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      throw new ApiError(400, 'Dữ liệu điểm danh phải là mảng không rỗng');
    }

    if (attendanceData.length > 100) {
      throw new ApiError(400, 'Không thể điểm danh quá 100 học sinh cùng lúc');
    }

    // Validate từng bản ghi điểm danh
    for (let i = 0; i < attendanceData.length; i++) {
      const record = attendanceData[i];
      
      if (!record.studentId) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: ID học sinh là bắt buộc`);
      }

      if (!record.timeAttendance) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: Thời gian điểm danh là bắt buộc`);
      }

      // Validate timeAttendance format
      const timeAttendance = new Date(record.timeAttendance);
      if (isNaN(timeAttendance.getTime())) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: Thời gian điểm danh không hợp lệ`);
      }

      // Validate type if provided
      if (record.type && !['active', 'inactive'].includes(record.type)) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: Loại điểm danh phải là 'active' hoặc 'inactive'`);
      }
    }

    // Check for duplicate student IDs
    const studentIds = attendanceData.map(record => record.studentId);
    const uniqueStudentIds = [...new Set(studentIds)];
    if (uniqueStudentIds.length !== studentIds.length) {
      throw new ApiError(400, 'Danh sách điểm danh có học sinh trùng lặp');
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho điểm danh thủ công của admin
const validateManualAttendanceByAdmin = (req, res, next) => {
  try {
    const { attendanceData } = req.body;
    const { classId } = req.params;

    if (!classId) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!attendanceData || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      throw new ApiError(400, 'Dữ liệu điểm danh phải là mảng không rỗng');
    }

    if (attendanceData.length > 200) {
      throw new ApiError(400, 'Không thể điểm danh quá 200 học sinh cùng lúc');
    }

    // Validate từng bản ghi điểm danh
    for (let i = 0; i < attendanceData.length; i++) {
      const record = attendanceData[i];
      
      if (!record.studentId) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: ID học sinh là bắt buộc`);
      }

      if (!record.timeAttendance) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: Thời gian điểm danh là bắt buộc`);
      }

      // Validate timeAttendance format
      const timeAttendance = new Date(record.timeAttendance);
      if (isNaN(timeAttendance.getTime())) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: Thời gian điểm danh không hợp lệ`);
      }

      // Validate type if provided
      if (record.type && !['active', 'inactive'].includes(record.type)) {
        throw new ApiError(400, `Bản ghi thứ ${i + 1}: Loại điểm danh phải là 'active' hoặc 'inactive'`);
      }
    }

    // Check for duplicate student IDs
    const studentIds = attendanceData.map(record => record.studentId);
    const uniqueStudentIds = [...new Set(studentIds)];
    if (uniqueStudentIds.length !== studentIds.length) {
      throw new ApiError(400, 'Danh sách điểm danh có học sinh trùng lặp');
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

// Validation middleware cho lấy danh sách học sinh để điểm danh
const validateGetStudentsForAttendance = (req, res, next) => {
  try {
    const { classId } = req.params;

    if (!classId) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};

module.exports = {
  validateCreateClassByAdmin,
  validateAddTeacherToClass,
  validateAddStudentToClass,
  validateAddMultipleStudentsToClass,
  validateRemoveStudentFromClass,
  validatePagination,
  // Manual attendance validations
  validateManualAttendanceByTeacher,
  validateManualAttendanceByAdmin,
  validateGetStudentsForAttendance
};
