const Grade = require('../Model/Grade');
const { ClassSchemaModel, ClassJoinedModel } = require('../Model/Class');
const User = require('../Model/User');
const { ROLES } = require('../utils/constants');
const { ApiError } = require('../middleware/catchingErrors/apiError');
const { runInTransaction } = require('../../db');

function validateGradeFields(gradeData) {
  const gradeFields = ['attendance', 'homework', 'midterm', 'final'];
  const errors = [];

  for (const field of gradeFields) {
    if (gradeData[field] !== undefined) {
      const value = gradeData[field];
      if (typeof value !== 'number' || value < 0 || value > 10) {
        errors.push(`${field} phải là số từ 0 đến 10`);
      }
    }
  }

  // Không cho phép client cập nhật letterGrade và gpaValue
  if (gradeData.letterGrade !== undefined) {
    errors.push('letterGrade không được phép cập nhật từ client');
  }
  
  if (gradeData.gpaValue !== undefined) {
    errors.push('gpaValue không được phép cập nhật từ client');
  }

  if (errors.length > 0) {
    throw new ApiError(400, errors.join(', '));
  }
}

function validateRequiredFields(data, requiredFields) {
  const missing = requiredFields.filter(field => !data[field]);
  if (missing.length > 0) {
    throw new ApiError(400, `Thiếu trường bắt buộc: ${missing.join(', ')}`);
  }
}

/**
 * Tính điểm tổng kết dựa trên 4 đầu điểm
 * Công thức: attendance 10%, homework 20%, midterm 30%, final 40%
 */
function calculateFinalScore(attendance, homework, midterm, final) {
  const weights = {
    attendance: 0.1,
    homework: 0.2,
    midterm: 0.3,
    final: 0.4
  };

  const finalScore = 
    (attendance ?? 0) * weights.attendance +
    (homework ?? 0) * weights.homework +
    (midterm ?? 0) * weights.midterm +
    (final ?? 0) * weights.final;

  return Math.round(finalScore * 100) / 100;
}

/**
 * Xếp loại điểm chữ dựa trên điểm số
 */
function calculateLetterGrade(finalScore) {
  if (finalScore >= 9.0) return 'A+';
  if (finalScore >= 8.5) return 'A';
  if (finalScore >= 8.0) return 'B+';
  if (finalScore >= 7.0) return 'B';
  if (finalScore >= 6.5) return 'C+';
  if (finalScore >= 5.5) return 'C';
  if (finalScore >= 5.0) return 'D+';
  if (finalScore >= 4.0) return 'D';
  return 'F';
}

/**
 * Tính GPA dựa trên điểm chữ
 */
function calculateGPA(letterGrade) {
  const gpaMap = {
    'A+': 4.0,
    'A': 3.7,
    'B+': 3.5,
    'B': 3.0,
    'C+': 2.5,
    'C': 2.0,
    'D+': 1.5,
    'D': 1.0,
    'F': 0.0
  };

  return gpaMap[letterGrade] ?? 0.0;
}

/**
 * Tính toán đầy đủ các chỉ số điểm
 */
function calculateGradeMetrics(gradeData) {
  const finalScore = calculateFinalScore(
    gradeData.attendance,
    gradeData.homework,
    gradeData.midterm,
    gradeData.final
  );

  const letterGrade = calculateLetterGrade(finalScore);
  const gpaValue = calculateGPA(letterGrade);

  return {
    finalScore,
    letterGrade,
    gpaValue
  };
}

// ============= PERMISSION CHECK FUNCTIONS =============

function ensureTeacherOrAdmin(user) {
  if (user.role !== ROLES.TEACHER && user.role !== ROLES.ADMIN) {
    throw new ApiError(403, 'Chỉ giáo viên và admin mới có quyền thực hiện hành động này');
  }
}

async function ensureTeacherAccessToClass(userId, classId) {
  const teacherAccess = await ClassJoinedModel.findOne({
    userId: userId,
    classId: classId,
    role: ROLES.TEACHER
  });

  if (!teacherAccess) {
    throw new ApiError(403, 'Bạn không có quyền quản lý lớp học này');
  }
}

async function checkAccessPermission(user, classId, studentId = null) {
  if (user.role === ROLES.ADMIN) {
    return;
  }

  const userId = user._id || user.id;

  if (user.role === ROLES.STUDENT) {
    if (studentId && studentId !== userId.toString()) {
      throw new ApiError(403, 'Bạn chỉ có thể xem điểm của mình');
    }
    return;
  }

  if (user.role === ROLES.TEACHER) {
    await ensureTeacherAccessToClass(userId, classId);
    return;
  }

  throw new ApiError(403, 'Bạn không có quyền truy cập');
}

// ============= DATABASE QUERY FUNCTIONS =============

async function findClassById(classId) {
  const classDoc = await ClassSchemaModel.findOne({
    _id: classId,
    isDelete: { $ne: true }
  });

  if (!classDoc) {
    throw new ApiError(404, 'Không tìm thấy lớp học');
  }

  return classDoc;
}

async function findStudentById(studentId) {
  const student = await User.findById(studentId);

  if (!student) {
    throw new ApiError(404, 'Không tìm thấy học sinh');
  }

  if (student.role !== ROLES.STUDENT) {
    throw new ApiError(400, 'Người dùng không phải là học sinh');
  }

  return student;
}

async function checkStudentInClass(studentId, classId) {
  const studentInClass = await ClassJoinedModel.findOne({
    userId: studentId,
    classId: classId,
    role: ROLES.STUDENT
  });

  if (!studentInClass) {
    throw new ApiError(400, 'Học sinh không có trong lớp học này');
  }

  return studentInClass;
}

async function findGradeById(gradeId) {
  const grade = await Grade.findById(gradeId);

  if (!grade) {
    throw new ApiError(404, 'Không tìm thấy điểm');
  }

  return grade;
}

async function findExistingGrade(classId, studentId) {
  return await Grade.findOne({
    classId: classId,
    studentId: studentId
  });
}

// ============= GRADE OPERATIONS =============

/**
 * Cập nhật điểm - chỉ cập nhật các field được gửi lên
 * KHÔNG tự động tính letterGrade và gpaValue
 */
async function updateGradeScores(classId, studentId, gradeData, userId, session) {
  const existingGrade = await findExistingGrade(classId, studentId);

  // Chuẩn bị data cập nhật - chỉ update những field được gửi lên
  const updateFields = {
    gradedBy: userId,
    updatedAt: new Date()
  };

  // Chỉ thêm field nếu có trong gradeData
  if (gradeData.attendance !== undefined) {
    updateFields.attendance = gradeData.attendance;
  }
  if (gradeData.homework !== undefined) {
    updateFields.homework = gradeData.homework;
  }
  if (gradeData.midterm !== undefined) {
    updateFields.midterm = gradeData.midterm;
  }
  if (gradeData.final !== undefined) {
    updateFields.final = gradeData.final;
  }

  let savedGrade;

  if (existingGrade) {
    // Cập nhật grade hiện có
    savedGrade = await Grade.findByIdAndUpdate(
      existingGrade._id,
      { $set: updateFields },
      { new: true, runValidators: true, session }
    );
  } else {
    const newGradeData = {
      classId: classId,
      studentId: studentId,
      attendance: gradeData.attendance ?? 0,
      homework: gradeData.homework ?? 0,
      midterm: gradeData.midterm ?? 0,
      final: gradeData.final ?? 0,
      gradedBy: userId
    };

    savedGrade = await Grade.create([newGradeData], { session });
    savedGrade = savedGrade[0];
  }

  await savedGrade.populate([
    { path: 'studentId', select: 'name email' },
    { path: 'gradedBy', select: 'name email' }
  ]);

  return {
    grade: savedGrade,
    isNew: !existingGrade
  };
}

/**
 * Tính toán và cập nhật letterGrade, gpaValue
 * CHỈ được gọi khi user yêu cầu tính điểm tổng kết
 */
async function calculateAndUpdateFinalGrade(classId, studentId, userId, session) {
  const existingGrade = await findExistingGrade(classId, studentId);

  if (!existingGrade) {
    throw new ApiError(404, 'Chưa có điểm thành phần. Vui lòng nhập điểm trước khi tính tổng kết');
  }

  // Tính toán letterGrade và gpaValue
  const { letterGrade, gpaValue } = calculateGradeMetrics({
    attendance: existingGrade.attendance,
    homework: existingGrade.homework,
    midterm: existingGrade.midterm,
    final: existingGrade.final
  });

  // Cập nhật vào database
  const updatedGrade = await Grade.findByIdAndUpdate(
    existingGrade._id,
    {
      $set: {
        letterGrade: letterGrade,
        gpaValue: gpaValue,
        gradedBy: userId,
        updatedAt: new Date()
      }
    },
    { new: true, runValidators: true, session }
  );

  await updatedGrade.populate([
    { path: 'studentId', select: 'name email' },
    { path: 'gradedBy', select: 'name email' }
  ]);

  return updatedGrade;
}

// ============= FORMAT FUNCTIONS =============

function formatGradeResponse(grade) {
  if (!grade) {
    return null;
  }

  return {
    _id: grade._id,
    classId: grade.classId,
    studentId: grade.studentId,
    attendance: grade.attendance ?? 0,
    homework: grade.homework ?? 0,
    midterm: grade.midterm ?? 0,
    final: grade.final ?? 0,
    letterGrade: grade.letterGrade ?? null,
    gpaValue: grade.gpaValue ?? null,
    gradedBy: grade.gradedBy,
    updatedAt: grade.updatedAt,
    createdAt: grade.createdAt
  };
}

function createEmptyGrade(classId, studentId) {
  return {
    classId: classId,
    studentId: studentId,
    attendance: 0,
    homework: 0,
    midterm: 0,
    final: 0,
    letterGrade: null,
    gpaValue: null,
    gradedBy: null,
    updatedAt: null
  };
}

function buildPaginationResponse(page, limit, total) {
  return {
    page: page,
    limit: limit,
    total: total,
    totalPages: Math.ceil(total / limit)
  };
}

// ============= MAIN SERVICE FUNCTIONS =============

/**
 * Cập nhật điểm thành phần (attendance, homework, midterm, final)
 * CHỈ cập nhật các field được gửi lên, không tự động tính letterGrade và gpaValue
 */
async function updateComponentGrades(gradeData, user) {
  console.log("gradeData::", gradeData);
  
  try {
    // Validate input
    validateRequiredFields(gradeData, ['classId', 'studentId']);
    validateGradeFields(gradeData);

    // Check permissions
    ensureTeacherOrAdmin(user);

    // Validate class, student, student in class
    await findClassById(gradeData.classId);
    await findStudentById(gradeData.studentId);
    await checkStudentInClass(gradeData.studentId, gradeData.classId);

    // Check teacher access
    const userId = user._id || user.id;
    if (user.role === ROLES.TEACHER) {
      await ensureTeacherAccessToClass(userId, gradeData.classId);
    }

    // Update grade scores
    return await runInTransaction(async (session) => {
      const { grade, isNew } = await updateGradeScores(
        gradeData.classId,
        gradeData.studentId,
        gradeData,
        userId,
        session
      );

      return {
        message: isNew ? 'Tạo điểm thành công' : 'Cập nhật điểm thành công',
        data: grade
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi cập nhật điểm: ${error.message}`);
  }
}

/**
 * Tính toán điểm tổng kết (letterGrade và gpaValue)
 * CHỈ được gọi khi user yêu cầu tính điểm
 */
async function calculateFinalGrade(classId, studentId, user) {
  try {
    // Validate input
    validateRequiredFields({ classId, studentId }, ['classId', 'studentId']);

    // Check permissions
    ensureTeacherOrAdmin(user);

    // Validate class, student, student in class
    await findClassById(classId);
    await findStudentById(studentId);
    await checkStudentInClass(studentId, classId);

    // Check teacher access
    const userId = user._id || user.id;
    if (user.role === ROLES.TEACHER) {
      await ensureTeacherAccessToClass(userId, classId);
    }

    // Calculate and update final grade
    return await runInTransaction(async (session) => {
      const updatedGrade = await calculateAndUpdateFinalGrade(
        classId,
        studentId,
        userId,
        session
      );

      return {
        message: 'Tính điểm tổng kết thành công',
        data: updatedGrade
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi tính điểm tổng kết: ${error.message}`);
  }
}

/**
 * Tính toán điểm tổng kết cho tất cả học sinh trong lớp
 */
async function calculateFinalGradesForClass(classId, user) {
  try {
    // Validate input
    validateRequiredFields({ classId }, ['classId']);

    // Check permissions
    ensureTeacherOrAdmin(user);

    // Validate class
    await findClassById(classId);

    // Check teacher access
    const userId = user._id || user.id;
    if (user.role === ROLES.TEACHER) {
      await ensureTeacherAccessToClass(userId, classId);
    }

    // Get all grades in class
    const grades = await Grade.find({ classId: classId });

    if (grades.length === 0) {
      throw new ApiError(400, 'Chưa có điểm nào trong lớp');
    }

    // Calculate for all students
    return await runInTransaction(async (session) => {
      const updatedGrades = [];

      for (const grade of grades) {
        const { letterGrade, gpaValue } = calculateGradeMetrics({
          attendance: grade.attendance,
          homework: grade.homework,
          midterm: grade.midterm,
          final: grade.final
        });

        const updated = await Grade.findByIdAndUpdate(
          grade._id,
          {
            $set: {
              letterGrade: letterGrade,
              gpaValue: gpaValue,
              gradedBy: userId,
              updatedAt: new Date()
            }
          },
          { new: true, runValidators: true, session }
        );

        await updated.populate([
          { path: 'studentId', select: 'name email' },
          { path: 'gradedBy', select: 'name email' }
        ]);

        updatedGrades.push(updated);
      }

      return {
        message: `Tính điểm tổng kết thành công cho ${updatedGrades.length} học sinh`,
        data: {
          totalUpdated: updatedGrades.length,
          grades: updatedGrades
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi tính điểm tổng kết lớp: ${error.message}`);
  }
}

/**
 * Lấy điểm của học sinh trong lớp
 */
async function getStudentGrades(classId, studentId, user) {
  try {
    // Validate input
    validateRequiredFields({ classId, studentId }, ['classId', 'studentId']);

    // Validate class
    await findClassById(classId);

    // Check access permissions
    await checkAccessPermission(user, classId, studentId);

    // Check student in class
    await checkStudentInClass(studentId, classId);

    // Get grade
    const grade = await Grade.findOne({
      classId: classId,
      studentId: studentId
    }).populate('gradedBy', 'name email');

    // Get student info
    const student = await User.findById(studentId).select('name email');

    return {
      message: 'Lấy điểm học sinh thành công',
      data: {
        student: student,
        grade: grade ? formatGradeResponse(grade) : createEmptyGrade(classId, studentId)
      }
    };

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi lấy điểm học sinh: ${error.message}`);
  }
}

/**
 * Lấy tất cả điểm trong lớp (teacher/admin only)
 */
async function getClassGrades(classId, user, filter = {}) {
  try {
    // Validate input
    validateRequiredFields({ classId }, ['classId']);

    // Check permissions
    ensureTeacherOrAdmin(user);

    // Validate class
    await findClassById(classId);

    // Check teacher access
    if (user.role === ROLES.TEACHER) {
      const userId = user._id || user.id;
      await ensureTeacherAccessToClass(userId, classId);
    }

    // Build query
    const query = { classId: classId };
    if (filter.studentId) {
      query.studentId = filter.studentId;
    }

    // Pagination
    const page = parseInt(filter.page) || 1;
    const limit = parseInt(filter.limit) || 20;
    const skip = (page - 1) * limit;

    // Fetch grades
    const [grades, totalGrades] = await Promise.all([
      Grade.find(query)
        .populate('studentId', 'name email')
        .populate('gradedBy', 'name email')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      Grade.countDocuments(query)
    ]);

    return {
      message: 'Lấy danh sách điểm lớp thành công',
      data: {
        grades: grades,
        pagination: buildPaginationResponse(page, limit, totalGrades)
      }
    };

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi lấy danh sách điểm lớp: ${error.message}`);
  }
}

/**
 * Xóa điểm
 */
async function deleteGrade(gradeId, user) {
  try {
    // Validate input
    validateRequiredFields({ gradeId }, ['gradeId']);

    // Check permissions
    ensureTeacherOrAdmin(user);

    // Find grade
    const grade = await findGradeById(gradeId);

    // Check teacher access
    if (user.role === ROLES.TEACHER) {
      const userId = user._id || user.id;
      await ensureTeacherAccessToClass(userId, grade.classId);
    }

    // Delete in transaction
    return await runInTransaction(async (session) => {
      await Grade.findByIdAndDelete(gradeId, { session });

      return {
        message: 'Xóa điểm thành công'
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi xóa điểm: ${error.message}`);
  }
}

/**
 * Tạo điểm cho nhiều học sinh cùng lúc
 */
async function createMultipleGrades(classId, students, user) {
  try {
    // Validate input
    validateRequiredFields({ classId }, ['classId']);
    
    if (!students || !Array.isArray(students) || students.length === 0) {
      throw new ApiError(400, 'Danh sách học sinh không được để trống');
    }

    if (students.length > 100) {
      throw new ApiError(400, 'Không thể tạo điểm cho quá 100 học sinh cùng lúc');
    }

    // Check permissions
    ensureTeacherOrAdmin(user);

    // Validate class
    await findClassById(classId);

    // Check teacher access
    if (user.role === ROLES.TEACHER) {
      const userId = user._id || user.id;
      await ensureTeacherAccessToClass(userId, classId);
    }

    // Validate each student data
    const validatedStudents = [];
    const errors = [];

    for (let i = 0; i < students.length; i++) {
      const studentData = students[i];
      
      try {
        // Validate required fields
        validateRequiredFields(studentData, ['studentId']);
        
        // Validate student exists and is in class
        await checkStudentInClass(studentData.studentId, classId);
        
        // Validate grade fields
        validateGradeFields(studentData);
        
        validatedStudents.push({
          ...studentData,
          classId: classId,
          gradedBy: user._id || user.id
        });
      } catch (error) {
        errors.push(`Học sinh thứ ${i + 1} (ID: ${studentData.studentId}): ${error.message}`);
      }
    }

    if (errors.length > 0) {
      throw new ApiError(400, `Lỗi validation: ${errors.join('; ')}`);
    }

    // Process in transaction
    return await runInTransaction(async (session) => {
      const results = [];
      const errors = [];

      for (const studentData of validatedStudents) {
        try {
          // Check if grade already exists
          const existingGrade = await Grade.findOne({
            classId: studentData.classId,
            studentId: studentData.studentId
          });

          let savedGrade;
          if (existingGrade) {
            // Update existing grade - chỉ cập nhật điểm thành phần, giữ nguyên letterGrade và gpaValue
            savedGrade = await Grade.findByIdAndUpdate(
              existingGrade._id,
              {
                attendance: studentData.attendance ?? existingGrade.attendance ?? 0,
                homework: studentData.homework ?? existingGrade.homework ?? 0,
                midterm: studentData.midterm ?? existingGrade.midterm ?? 0,
                final: studentData.final ?? existingGrade.final ?? 0,
                // Không cập nhật letterGrade và gpaValue từ client
                gradedBy: studentData.gradedBy,
                updatedAt: new Date()
              },
              { new: true, runValidators: true, session }
            );
          } else {
            // Create new grade - chỉ tạo với điểm thành phần, letterGrade và gpaValue để trống
            const newGrade = new Grade({
              classId: studentData.classId,
              studentId: studentData.studentId,
              attendance: studentData.attendance ?? 0,
              homework: studentData.homework ?? 0,
              midterm: studentData.midterm ?? 0,
              final: studentData.final ?? 0,
              letterGrade: '', // Để trống, chỉ được tính bởi hệ thống
              gpaValue: 0,     // Để trống, chỉ được tính bởi hệ thống
              gradedBy: studentData.gradedBy
            });

            savedGrade = await newGrade.save({ session });
          }

          // Populate student info
          await savedGrade.populate([
            { path: 'studentId', select: 'name email' },
            { path: 'gradedBy', select: 'name email' }
          ]);

          results.push(savedGrade);
        } catch (error) {
          errors.push(`Lỗi xử lý học sinh ${studentData.studentId}: ${error.message}`);
        }
      }

      if (errors.length > 0 && results.length === 0) {
        throw new ApiError(500, `Tất cả đều lỗi: ${errors.join('; ')}`);
      }

      return {
        message: `Tạo điểm thành công cho ${results.length} học sinh${errors.length > 0 ? `, ${errors.length} lỗi` : ''}`,
        data: {
          successCount: results.length,
          errorCount: errors.length,
          grades: results,
          errors: errors.length > 0 ? errors : undefined
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi tạo điểm cho nhiều học sinh: ${error.message}`);
  }
}

/**
 * Lấy thống kê điểm của lớp
 */
async function getClassGradeStatistics(classId, user) {
  try {
    // Validate input
    validateRequiredFields({ classId }, ['classId']);

    // Check permissions
    ensureTeacherOrAdmin(user);

    // Validate class
    const classDoc = await findClassById(classId);

    // Check teacher access
    if (user.role === ROLES.TEACHER) {
      const userId = user._id || user.id;
      await ensureTeacherAccessToClass(userId, classId);
    }

    // Get student IDs in class
    const studentIds = await ClassJoinedModel.distinct('userId', { 
      classId: classId, 
      role: ROLES.STUDENT 
    });

    // Fetch grades and students in parallel
    const [allGrades, students] = await Promise.all([
      Grade.find({ classId: classId }).populate('studentId', 'name email'),
      User.find({ _id: { $in: studentIds } }).select('_id name email')
    ]);

    // Tính thống kê theo loại điểm
    const gradeDistribution = {
      'A+': 0, 'A': 0, 'B+': 0, 'B': 0, 
      'C+': 0, 'C': 0, 'D+': 0, 'D': 0, 'F': 0
    };

    let totalGPA = 0;
    let gradeCount = 0;

    allGrades.forEach(grade => {
      if (grade.letterGrade) {
        gradeDistribution[grade.letterGrade] = (gradeDistribution[grade.letterGrade] || 0) + 1;
        totalGPA += grade.gpaValue || 0;
        gradeCount++;
      }
    });

    const averageGPA = gradeCount > 0 ? (totalGPA / gradeCount).toFixed(2) : 0;

    return {
      message: 'Lấy thống kê điểm thành công',
      data: {
        classInfo: {
          _id: classDoc._id,
          name: classDoc.name,
          description: classDoc.description
        },
        statistics: {
          totalStudents: students.length,
          totalGrades: allGrades.length,
          studentsWithGrades: allGrades.length,
          studentsWithoutGrades: students.length - allGrades.length,
          studentsWithFinalGrade: gradeCount,
          averageGPA: averageGPA,
          gradeDistribution: gradeDistribution
        },
        students: students,
        grades: allGrades
      }
    };

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi lấy thống kê điểm: ${error.message}`);
  }
}


/**
 * Xuất điểm lớp ra file Excel
 * Học sinh thiếu điểm nào thì để trống, có điểm thì mapping ra
 */
async function exportClassGradesExcel(classId, user) {
  try {
    const path = require('path');
    const fs = require('fs');
    const { 
      createWorkbook, 
      createWorksheet, 
      setHeaders, 
      addDataToWorksheet,
      autoFitColumns,
      addTableBorders,
      DEFAULT_HEADER_STYLE
    } = require('../utils/excel');

    // Validate input
    validateRequiredFields({ classId }, ['classId']);

    // Check permissions (only teacher/admin)
    ensureTeacherOrAdmin(user);

    // Validate class
    const classDoc = await findClassById(classId);

    // Check teacher access
    if (user.role === ROLES.TEACHER) {
      const userId = user._id || user.id;
      await ensureTeacherAccessToClass(userId, classId);
    }

    // Get all students in class
    const studentJoins = await ClassJoinedModel.find({
      classId: classId,
      role: ROLES.STUDENT
    }).populate('userId', 'name email');

    if (studentJoins.length === 0) {
      throw new ApiError(400, 'Lớp học chưa có học sinh nào');
    }

    const studentIds = studentJoins.map(join => join.userId._id);

    // Get all grades for these students
    const grades = await Grade.find({
      classId: classId,
      studentId: { $in: studentIds }
    });

    // Create a map for quick grade lookup
    const gradeMap = new Map();
    grades.forEach(grade => {
      gradeMap.set(grade.studentId.toString(), grade);
    });

    // Prepare data for Excel
    const excelData = [];
    let stt = 1;

    for (const join of studentJoins) {
      const student = join.userId;
      const studentId = student._id.toString();
      const grade = gradeMap.get(studentId);

      // Mapping: nếu có điểm thì hiển thị, không có thì để trống
      const row = {
        stt: stt++,
        mssv: student.email ? student.email.split('@')[0] : '',
        hoTen: student.name || '',
        email: student.email || '',
        // Điểm thành phần - nếu không có hoặc = 0 thì để trống
        chuyenCan: grade && grade.attendance !== undefined && grade.attendance !== 0 ? grade.attendance : '',
        baiTap: grade && grade.homework !== undefined && grade.homework !== 0 ? grade.homework : '',
        giuaKy: grade && grade.midterm !== undefined && grade.midterm !== 0 ? grade.midterm : '',
        cuoiKy: grade && grade.final !== undefined && grade.final !== 0 ? grade.final : '',
        // Điểm tổng kết - chỉ hiển thị khi đã được tính
        diemChu: grade && grade.letterGrade ? grade.letterGrade : '',
        diemSo: grade && grade.gpaValue !== undefined && grade.gpaValue !== null ? grade.gpaValue : ''
      };

      excelData.push(row);
    }

    // Create Excel workbook
    const workbook = createWorkbook();
    const worksheet = createWorksheet(workbook, 'Bảng điểm');

    // Define headers
    const headers = [
      { title: 'STT', key: 'stt', width: 8 },
      { title: 'MSSV', key: 'mssv', width: 15 },
      { title: 'Họ và Tên', key: 'hoTen', width: 25 },
      { title: 'Email', key: 'email', width: 30 },
      { title: 'Chuyên cần (10%)', key: 'chuyenCan', width: 18 },
      { title: 'Bài tập (20%)', key: 'baiTap', width: 18 },
      { title: 'Giữa kỳ (30%)', key: 'giuaKy', width: 18 },
      { title: 'Cuối kỳ (40%)', key: 'cuoiKy', width: 18 },
      { title: 'Điểm chữ', key: 'diemChu', width: 12 },
      { title: 'GPA', key: 'diemSo', width: 10 }
    ];

    // Set headers with style
    setHeaders(worksheet, headers, DEFAULT_HEADER_STYLE);

    // Add data
    addDataToWorksheet(worksheet, excelData);

    // Style for data cells
    worksheet.eachRow((row, rowNumber) => {
      row.eachCell((cell, colNumber) => {
        // Border for all cells
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };

        // Alignment
        if (rowNumber === 1) {
          // Header row
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else {
          // Data rows
          if (colNumber === 1) {
            // STT column - center
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          } else if (colNumber >= 5 && colNumber <= 10) {
            // Score columns - center
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
          } else {
            // Text columns - left
            cell.alignment = { horizontal: 'left', vertical: 'middle' };
          }
        }
      });
    });

    // Auto fit columns
    autoFitColumns(worksheet);

    // Create temp directory if not exists
    const tempDir = path.join(__dirname, '../../temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Generate filename
    const timestamp = Date.now();
    const className = classDoc.name.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `Diem_${className}_${timestamp}.xlsx`;
    const filepath = path.join(tempDir, filename);

    // Write file
    await workbook.xlsx.writeFile(filepath);

    return {
      message: 'Xuất file Excel thành công',
      data: {
        filepath: filepath,
        filename: filename,
        totalStudents: excelData.length,
        studentsWithGrades: grades.length,
        studentsWithoutGrades: excelData.length - grades.length
      }
    };

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi xuất file Excel: ${error.message}`);
  }
}

module.exports = {
  updateComponentGrades,
  
  calculateFinalGrade,
  calculateFinalGradesForClass,
  
  getStudentGrades,
  getClassGrades,
  getClassGradeStatistics,
  
  deleteGrade,
  createMultipleGrades,
  exportClassGradesExcel,
  
  createGrade: updateComponentGrades,
  updateGrade: updateComponentGrades,
  
  // Aliases for new endpoints
  calculateSingleStudentGrade: calculateFinalGrade,
  calculateClassGrades: calculateFinalGradesForClass,
  upsertGrade: updateComponentGrades
};