const classService = require('../services/ClassService');
const { helper } = require('../utils/fun');
const { ApiError } = require('../middleware/catchingErrors/apiError');
const path = require('path');
const fs = require('fs');


// Handler for creating a new class
async function createClassHandler(req, res) {
  try {
    const {name} = req.body;
    if(!name) {
      res.status(400).json({ message: "Thiếu trường tên lớp" });
      return;
    }
    const newClass = await classService.createClass({classData: req.body, user: req.user});
    res.status(201).json({ message: 'Class created successfully', data: newClass });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

async function getAllClassesHandler(req, res) {
  try {
    const classes = await classService.getAllClasses(req.user, req.query);
    res.status(200).json({ data: classes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}
async function getAllClassesByAminHandler(req, res) {
  try {
    const classes = await classService.getAllClassesWithDetails(req.query);
    res.status(200).json({ data: classes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// Handler for getting a class by ID
async function getClassByIdHandler(req, res) {
  try {
    const { id } = req.params;
    const classDoc = await classService.getClassInfo(id, req.user);
    res.status(200).json({ data: classDoc });
  } catch (error) {
    res.status(404).json({ message: error.message });
  }
}

// Handler for updating a class
async function updateClassHandler(req, res) {
  try {
    const { id } = req.params;
    const updateData = req.body;
    const updatedClass = await classService.updateClass(id, updateData);
    res.status(200).json({ message: 'Class updated successfully', data: updatedClass });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

// Handler for deleting a class
async function deleteClassHandler(req, res) {
  try {
    const { id } = req.params;
    const deletedClass = await classService.deleteClass(id);
    res.status(200).json({ message: 'Class deleted successfully', data: deletedClass });
  } catch (error) {
    res.status(404).json({ message: error.message });
  }
}

async function joinClassHandler(req, res) {
  try {
    const { id } = req.params; 
    const { userId, role } = req.body;
    const join = await classService.joinClass(userId, id, role);
    res.status(201).json({ message: 'Joined class successfully', data: join });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

// Handler for getting joined classes for a user
async function getJoinedClassesHandler(req, res) {
  try {
    const { userId } = req.params;
    const classes = await classService.getJoinedClasses(userId);
    res.status(200).json({ data: classes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// Handler for getting members of a class
async function getClassMembersHandler(req, res) {
  try {
    const { id } = req.params; // classId
    const members = await classService.getClassMembers(id);
    res.status(200).json({ data: members });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}


async function exportClassMembersHandler(req, res) {
  try {
    const { id } = req.params;
    const filter = req.query;
    
    if (!id) {
        return res.status(400).json({
            success: false,
            message: 'id là bắt buộc'
        });
    }
    
    const result = await classService.exportAttendanceExcel(id, filter);
    const { pathFile, fileName } = result;
    
    // Set response type
    res.type = path.extname(pathFile);
    
    // Set headers
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-cache');
    
    // Tạo stream để gửi file
    const stream = fs.createReadStream(pathFile);
    
    // Pipe stream vào response
    stream.pipe(res);
    
    // Xóa file sau khi stream hoàn thành
    stream.on('end', () => {
        classService.deleteFileSync(pathFile);
    });
    
    // Xử lý lỗi stream
    stream.on('error', (error) => {
        console.error('Stream error:', error);
        classService.deleteFileSync(pathFile);
        if (!res.headersSent) {
            res.status(500).json({
                success: false,
                message: 'Lỗi khi stream file',
                error: error.message
            });
        }
    });
    
  } catch (error) {
      console.error('Export attendance excel error:', error);
      res.status(404).json({
          success: false,
          message: error.message ||  'Lỗi khi xuất file Excel điểm danh',
          error: error.message,
      });
  }
}
// ==================== ADMIN HANDLERS ====================

// Admin tạo lớp học
async function createClassByAdminHandler(req, res) {
  try {
    const { name, description, teacherId, code, academicCredit } = req.body;
    
    // Validate required fields
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Tên lớp học là bắt buộc'
      });
    }

    if (!teacherId) {
      return res.status(400).json({
        success: false,
        message: 'ID giáo viên là bắt buộc'
      });
    }

    const classData = {
      name: name.trim(),
      description: description || '',
      teacherId: teacherId,
      code: code || helper.generaUniCode(10),
      academicCredit
    };

    const result = await classService.createClassByAdmin(classData);

    res.status(201).json({
      success: true,
      message: 'Tạo lớp học thành công',
      data: result
    });

  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Create class by admin error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tạo lớp học'
    });
  }
}

// Admin thêm giáo viên vào lớp
async function addTeacherToClassHandler(req, res) {
  try {
    const { classId } = req.params;
    const { teacherId } = req.body;

    if (!teacherId) {
      return res.status(400).json({
        success: false,
        message: 'ID giáo viên là bắt buộc'
      });
    }

    const result = await classService.addTeacherToClass(classId, teacherId);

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

    console.error('Add teacher to class error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi thêm giáo viên vào lớp'
    });
  }
}

// Admin thêm học sinh vào lớp
async function addStudentToClassHandler(req, res) {
  try {
    const { classId } = req.params;
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: 'ID học sinh là bắt buộc'
      });
    }

    const result = await classService.addStudentToClass(classId, studentId);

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

    console.error('Add student to class error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi thêm học sinh vào lớp'
    });
  }
}

// Admin thêm nhiều học sinh vào lớp
async function addMultipleStudentsToClassHandler(req, res) {
  try {
    const { classId } = req.params;
    const { studentIds } = req.body;

    if (!studentIds || !Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Danh sách ID học sinh là bắt buộc và phải là mảng không rỗng'
      });
    }

    const result = await classService.addMultipleStudentsToClass(classId, studentIds);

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

    console.error('Add multiple students to class error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi thêm nhiều học sinh vào lớp'
    });
  }
}

// Admin xóa học sinh khỏi lớp
async function removeStudentFromClassHandler(req, res) {
  try {
    const { classId, studentId } = req.params;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: 'ID học sinh là bắt buộc'
      });
    }

    const result = await classService.removeStudentFromClass(classId, studentId);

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

    console.error('Remove student from class error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi xóa học sinh khỏi lớp'
    });
  }
}

// Admin lấy danh sách học sinh trong lớp
async function getClassStudentsHandler(req, res) {
  try {
    const { classId } = req.params;
    const { page = 1, limit = 10, search = '' } = req.query;

    if (!classId) {
      return res.status(400).json({
        success: false,
        message: 'ID lớp học không hợp lệ'
      });
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await classService.getClassById(classId);
    if (!classDoc) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy lớp học'
      });
    }

    // Lấy danh sách học sinh với phân trang
    const studentIds = await classService.getClassMembers(classId);
    
    if (studentIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          students: [],
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: 0,
            totalPages: 0
          }
        }
      });
    }

    // Tìm kiếm học sinh theo tên hoặc email
    const User = require('../Model/User');
    const query = {
      _id: { $in: studentIds },
      role: 'student'
    };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const totalStudents = await User.countDocuments(query);
    const students = await User.find(query)
      .select('_id name email createdAt')
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      data: {
        students,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: totalStudents,
          totalPages: Math.ceil(totalStudents / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('Get class students error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách học sinh'
    });
  }
}

// ==================== MANUAL ATTENDANCE HANDLERS ====================

// Giáo viên điểm danh thủ công cho học sinh
async function manualAttendanceByTeacherHandler(req, res) {
  try {
    const { classId } = req.params;
    const { attendanceData } = req.body;
    const teacherId = req.user._id || req.user.id;

    if (!attendanceData || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Dữ liệu điểm danh không hợp lệ'
      });
    }

    const result = await classService.manualAttendanceByTeacher(classId, attendanceData, teacherId);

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

    console.error('Manual attendance by teacher error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi điểm danh thủ công'
    });
  }
}

// Admin điểm danh thủ công cho học sinh
async function manualAttendanceByAdminHandler(req, res) {
  try {
    const { classId } = req.params;
    const { attendanceData } = req.body;

    if (!attendanceData || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Dữ liệu điểm danh không hợp lệ'
      });
    }

    const result = await classService.manualAttendanceByAdmin(classId, attendanceData);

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

    console.error('Manual attendance by admin error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi admin điểm danh thủ công'
    });
  }
}

// Lấy danh sách học sinh để điểm danh thủ công
async function getStudentsForManualAttendanceHandler(req, res) {
  try {
    const { classId } = req.params;
    const user = req.user;

    const result = await classService.getStudentsForManualAttendance(classId, user);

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

    console.error('Get students for manual attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách học sinh'
    });
  }
}

module.exports = {
  createClassHandler,
  getAllClassesHandler,
  getClassByIdHandler,
  updateClassHandler,
  deleteClassHandler,
  joinClassHandler,
  getJoinedClassesHandler,
  getClassMembersHandler,
  exportClassMembersHandler,
  getAllClassesByAminHandler,
  // Admin handlers
  createClassByAdminHandler,
  addTeacherToClassHandler,
  addStudentToClassHandler,
  addMultipleStudentsToClassHandler,
  removeStudentFromClassHandler,
  getClassStudentsHandler,
  // Manual attendance handlers
  manualAttendanceByTeacherHandler,
  manualAttendanceByAdminHandler,
  getStudentsForManualAttendanceHandler
};