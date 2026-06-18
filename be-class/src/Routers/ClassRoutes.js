const express = require('express');
const classController = require('../Controllers/ClassController'); // Import the class controller
const { authMiddleware, authAminMiddleware } = require('../middleware/authMiddleware');
const {
  validateCreateClassByAdmin,
  validateAddTeacherToClass,
  validateAddStudentToClass,
  validateAddMultipleStudentsToClass,
  validateRemoveStudentFromClass,
  validatePagination,
  validateManualAttendanceByTeacher,
  validateManualAttendanceByAdmin,
  validateGetStudentsForAttendance
} = require('../middleware/validationMiddleware');
const { 
  upsertGradeHandler, 
  getClassGradesHandler, 
  getClassGradeStatisticsHandler, 
  getStudentGradesHandler, 
  deleteGradeHandler,
  calculateSingleStudentGradeHandler,
  calculateClassGradesHandler,
  createMultipleGradesHandler,
  exportClassGradesHandler
} = require('../Controllers/GradeController');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authMiddleware);

router.get('/by-admin', authAminMiddleware, validatePagination, classController.getAllClassesByAminHandler); // Get all classes for admin

router.post('/admin/create', authAminMiddleware, validateCreateClassByAdmin, classController.createClassByAdminHandler); // Admin create class
router.post('/admin/:classId/teacher', authAminMiddleware, validateAddTeacherToClass, classController.addTeacherToClassHandler); // Admin add teacher to class
router.post('/admin/:classId/student', authAminMiddleware, validateAddStudentToClass, classController.addStudentToClassHandler); // Admin add single student to class
router.post('/admin/:classId/students', authAminMiddleware, validateAddMultipleStudentsToClass, classController.addMultipleStudentsToClassHandler); // Admin add multiple students to class
router.delete('/admin/:classId/student/:studentId', authAminMiddleware, validateRemoveStudentFromClass, classController.removeStudentFromClassHandler); // Admin remove student from class
router.get('/admin/:classId/students', authAminMiddleware, validatePagination, classController.getClassStudentsHandler); // Admin get class students

// Manual attendance routes
router.get('/:classId/students-for-attendance', validateGetStudentsForAttendance, classController.getStudentsForManualAttendanceHandler); // Get students for manual attendance
router.post('/:classId/teacher/manual-attendance', validateManualAttendanceByTeacher, classController.manualAttendanceByTeacherHandler); // Teacher manual attendance
router.post('/admin/:classId/manual-attendance', authAminMiddleware, validateManualAttendanceByAdmin, classController.manualAttendanceByAdminHandler); // Admin manual attendance

 
router.post('/:id/join', classController.joinClassHandler); // Join a class
router.get('/user/:userId', classController.getJoinedClassesHandler); // Get joined classes for a user

router.get('/:id/members', classController.getClassMembersHandler); // Get members of a class
router.post('/', classController.createClassHandler); // Create a new class
router.get('/', classController.getAllClassesHandler); // Get all classes
router.get('/:id', classController.getClassByIdHandler); // Get class by ID
router.put('/:id', classController.updateClassHandler); // Update class by ID
router.delete('/:id', classController.deleteClassHandler); // Delete class by ID


// ==================== GRADE MANAGEMENT ROUTES ====================

// 1. Cập nhật điểm thành phần (teacher/admin)
router.post('/:classId/grades', authAminMiddleware, upsertGradeHandler);

// 2. Tạo điểm cho nhiều học sinh cùng lúc (teacher/admin)
router.post('/:classId/grades/multiple', authAminMiddleware, createMultipleGradesHandler);

// 3. Tính điểm tổng kết cho 1 học sinh (teacher/admin)
router.post('/:classId/calculate-grades/:studentId', authAminMiddleware, calculateSingleStudentGradeHandler);

// 4. Tính điểm tổng kết cho cả lớp (teacher/admin)
router.post('/:classId/calculate-grades', authAminMiddleware, calculateClassGradesHandler);

// 5. Xem điểm của 1 học sinh (student/teacher/admin)
router.get('/:classId/grades/:studentId', getStudentGradesHandler);

// 6. Xem danh sách điểm lớp (teacher/admin)
router.get('/:classId/grades', authAminMiddleware, getClassGradesHandler);

// 7. Thống kê điểm lớp (teacher/admin)
router.get('/:classId/static-grades', authAminMiddleware, getClassGradeStatisticsHandler);

// 8. Xóa điểm (teacher/admin)
router.delete('/:classId/:gradeId', authAminMiddleware, deleteGradeHandler);

// 9. Xuất file Excel điểm lớp (teacher/admin)
router.get('/:classId/export-grades', authAminMiddleware, exportClassGradesHandler);

// Export functionality
router.get('/:id/download', classController.exportClassMembersHandler); // Export class members

module.exports = router;