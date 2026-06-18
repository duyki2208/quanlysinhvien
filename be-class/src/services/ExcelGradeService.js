const ExcelJS = require('exceljs');
const Grade = require('../Model/Grade');
const User = require('../Model/User');
const { ClassSchemaModel, ClassJoinedModel } = require('../Model/Class');
const { ROLES } = require('../utils/constants');
const { ApiError } = require('../middleware/catchingErrors/apiError');
const { runInTransaction } = require('../../db');

// Xử lý file Excel và tạo/cập nhật điểm
async function processExcelGrades(filePath, classId, user) {
  try {
    // Kiểm tra quyền truy cập
    if (user.role !== ROLES.TEACHER && user.role !== ROLES.ADMIN) {
      throw new ApiError(403, 'Chỉ giáo viên và admin mới có quyền upload điểm');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Kiểm tra quyền giáo viên với lớp (nếu không phải admin)
    if (user.role === ROLES.TEACHER) {
      const teacherAccess = await ClassJoinedModel.findOne({
        userId: user._id || user.id,
        classId: classId,
        role: ROLES.TEACHER
      });

      if (!teacherAccess) {
        throw new ApiError(403, 'Bạn không có quyền upload điểm trong lớp học này');
      }
    }

    // Đọc file Excel
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    
    const worksheet = workbook.getWorksheet(1); // Lấy sheet đầu tiên
    if (!worksheet) {
      throw new ApiError(400, 'File Excel không có dữ liệu');
    }

    // Lấy header row (dòng đầu tiên)
    const headerRow = worksheet.getRow(1);
    const headers = [];
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber] = cell.value;
    });

    // Validate headers
    const expectedHeaders = ['MSSV', 'Họ và tên', 'Email', 'Chuyên cần', 'Bài tập', 'Giữa kỳ', 'Cuối kỳ'];
    const headerMap = {};
    
    expectedHeaders.forEach(expectedHeader => {
      const colIndex = headers.findIndex(header => 
        header && header.toString().toLowerCase().includes(expectedHeader.toLowerCase())
      );
      if (colIndex === -1) {
        throw new ApiError(400, `Thiếu cột "${expectedHeader}" trong file Excel`);
      }
      headerMap[expectedHeader] = colIndex;
    });

    const results = [];
    const errors = [];        
    let rowNumber = 2; // Bắt đầu từ dòng 2 (sau header)

    // Lấy danh sách học sinh trong lớp để validate
    const studentIds = await ClassJoinedModel.distinct('userId', { 
      classId: classId, 
      role: ROLES.STUDENT 
    });
    const students = await User.find({ _id: { $in: studentIds } })
      .select('_id name email');

    const studentMap = {};
    students.forEach(student => {
      if (student._id) {
        studentMap[student._id] = student;
      }
      if (student.email) {
        studentMap[student.email] = student;
      }
      if (student.name) {
        studentMap[student.name] = student;
      }
    });

    // Xử lý từng dòng dữ liệu
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Bỏ qua header row

      try {
        const rowData = {};
        row.eachCell((cell, colNumber) => {
          rowData[colNumber] = cell.value;
        });

        // Lấy dữ liệu từ các cột
        const mssv = rowData[headerMap['MSSV']];
        const name = rowData[headerMap['Họ và tên']];
        const email = rowData[headerMap['Email']];
        const attendance = parseFloat(rowData[headerMap['Chuyên cần']]) || 0;
        const homework = parseFloat(rowData[headerMap['Bài tập']]) || 0;
        const midterm = parseFloat(rowData[headerMap['Giữa kỳ']]) || 0;
        const final = parseFloat(rowData[headerMap['Cuối kỳ']]) || 0;

        // Validate dữ liệu
        if (!mssv && !name && !email) {
          return; // Bỏ qua dòng trống
        }

        // Tìm học sinh
        let student = null;
        if (mssv) student = studentMap[mssv];
        if (!student && email) student = studentMap[email];
        if (!student && name) student = studentMap[name];

        if (!student) {
          errors.push({
            row: rowNumber,
            error: `Không tìm thấy học sinh: ${mssv || name || email}`
          });
          return;
        }

        // Validate điểm số
        if (attendance < 0 || attendance > 10) {
          errors.push({
            row: rowNumber,
            student: student.name,
            error: `Điểm chuyên cần phải từ 0-10: ${attendance}`
          });
          return;
        }

        if (homework < 0 || homework > 10) {
          errors.push({
            row: rowNumber,
            student: student.name,
            error: `Điểm bài tập phải từ 0-10: ${homework}`
          });
          return;
        }

        if (midterm < 0 || midterm > 10) {
          errors.push({
            row: rowNumber,
            student: student.name,
            error: `Điểm giữa kỳ phải từ 0-10: ${midterm}`
          });
          return;
        }

        if (final < 0 || final > 10) {
          errors.push({
            row: rowNumber,
            student: student.name,
            error: `Điểm cuối kỳ phải từ 0-10: ${final}`
          });
          return;
        }

        results.push({
          studentId: student._id,
          studentName: student.name,
          attendance,
          homework,
          midterm,
          final,
        });

      } catch (error) {
        errors.push({
          row: rowNumber,
          error: `Lỗi xử lý dòng: ${error.message}`
        });
      }
    });

    // Lưu điểm vào database
    const savedGrades = [];
    const updateErrors = [];

    for (const gradeData of results) {
      try {
        await runInTransaction(async (session) => {
          // Kiểm tra xem điểm đã tồn tại chưa
          const existingGrade = await Grade.findOne({
            classId: classId,
            studentId: gradeData.studentId
          });

          if (existingGrade) {
            // Cập nhật điểm hiện có
            const updatedGrade = await Grade.findByIdAndUpdate(
              existingGrade._id,
              {
                attendance: gradeData.attendance,
                homework: gradeData.homework,
                midterm: gradeData.midterm,
                final: gradeData.final,
                gradedBy: user._id || user.id,
                updatedAt: new Date()
              },
              { new: true, runValidators: true, session }
            );
            savedGrades.push({
              studentId: gradeData.studentId,
              studentName: gradeData.studentName,
              action: 'updated',
              grade: updatedGrade
            });
          } else {
            // Tạo điểm mới
            const newGrade = new Grade({
              classId: classId,
              studentId: gradeData.studentId,
              attendance: gradeData.attendance,
              homework: gradeData.homework,
              midterm: gradeData.midterm,
              final: gradeData.final,
              gradedBy: user._id || user.id
            });

            const savedGrade = await newGrade.save({ session });
            savedGrades.push({
              studentId: gradeData.studentId,
              studentName: gradeData.studentName,
              action: 'created',
              grade: savedGrade
            });
          }
        });
      } catch (error) {
        updateErrors.push({
          studentId: gradeData.studentId,
          studentName: gradeData.studentName,
          error: error.message
        });
      }
    }

    return {
      message: `Xử lý file Excel thành công`,
      data: {
        totalRows: results.length + errors.length,
        successCount: savedGrades.length,
        errorCount: errors.length + updateErrors.length,
        savedGrades: savedGrades,
        errors: [...errors, ...updateErrors],
        classInfo: {
          _id: classDoc._id,
          name: classDoc.name
        }
      }
    };

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi xử lý file Excel: ${error.message}`);
  }
}

// Tạo file Excel mẫu
async function createSampleExcel(classId, user) {
  try {
    // Kiểm tra quyền truy cập
    if (user.role !== ROLES.TEACHER && user.role !== ROLES.ADMIN) {
      throw new ApiError(403, 'Chỉ giáo viên và admin mới có quyền tạo file mẫu');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Lấy danh sách học sinh trong lớp
    const studentIds = await ClassJoinedModel.distinct('userId', { 
      classId: classId, 
      role: ROLES.STUDENT 
    });
    const students = await User.find({ _id: { $in: studentIds } })
      .select('_id name email studentId');

    // Tạo workbook
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Điểm số');

    // Tạo header
    worksheet.columns = [
      { header: 'MSSV', key: 'mssv', width: 15 },
      { header: 'Họ và tên', key: 'name', width: 25 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Chuyên cần', key: 'attendance', width: 12 },
      { header: 'Bài tập', key: 'homework', width: 12 },
      { header: 'Giữa kỳ', key: 'midterm', width: 12 },
      { header: 'Cuối kỳ', key: 'final', width: 12 },
    ];

    // Style cho header
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // Thêm dữ liệu mẫu cho từng học sinh
    students.forEach(student => {
      worksheet.addRow({
        mssv: student.studentId || '',
        name: student.name || '',
        email: student.email || '',
        attendance: 0,
        homework: 0,
        midterm: 0,
        final: 0,
      });
    });

    // Thêm hướng dẫn
    worksheet.addRow({});
    worksheet.addRow({ mssv: 'HƯỚNG DẪN:' });
    worksheet.addRow({ mssv: '1. Điểm số từ 0-10' });
    worksheet.addRow({ mssv: '4. Không xóa các cột header' });
    worksheet.addRow({ mssv: '5. Lưu file dưới định dạng .xlsx' });

    // Style cho hướng dẫn
    for (let i = students.length + 2; i <= students.length + 8; i++) {
      worksheet.getRow(i).font = { italic: true, color: { argb: 'FF666666' } };
    }

    return workbook;

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi tạo file mẫu: ${error.message}`);
  }
}

module.exports = {
  processExcelGrades,
  createSampleExcel
};

