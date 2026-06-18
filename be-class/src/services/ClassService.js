const ExcelJS = require('exceljs');
const { runInTransaction } = require('../../db');
const { ClassSchemaModel, ClassJoinedModel, AttendanceClassModel } = require('../Model/Class');
const { qrHistoryModel } = require('../Model/QR');
const User = require('../Model/User');
const Grade = require('../Model/Grade');
const { ROLES } = require('../utils/constants');
const { helper } = require('../utils/fun');
const { ApiError } = require('../middleware/catchingErrors/apiError');
const path = require('path');
const fs = require('fs');


async function createClass({classData, user}) {
  try {
    const existingClass = await ClassSchemaModel.findOne({ $or : [
      {
        name: classData.name,
        uniqueCode: classData.code
      } 
    ], createdBy: classData.teacherId || user._id || user.id });

    if (existingClass) {
      throw new Error('Tên lớp hoặc mã lớp đã tồn tại');
    }
   return  await runInTransaction(async (session) => {
      const newClass = new ClassSchemaModel({ ...classData,  uniqueCode: classData.code || helper.generaUniCode(10), createdBy: classData.teacherId || user._id || user.id });
      const teacherJoin = new ClassJoinedModel({ userId: classData.teacherId || user._id || user.id, classId: newClass._id, role: ROLES.TEACHER });
      await teacherJoin.save({ session });
      return await newClass.save({ session });
    });
  } catch (error) {
    throw new Error(`Lỗi tạo lớp: ${error.message}`);
  }
}

// LẤY DANH SÁCH LỚP HOC
async function getAllClasses(user, filter = {page: 1, limit: 10}) {
  try {
    const query = {
      $or: [
        { isDelete: { $exists: false } }, 
        { isDelete: false }
      ]
    };
    
    if(filter?.search) {
      query.name = { $regex: filter.search, $options: 'i' };
    }

    // Lấy danh sách classId mà user đã tham gia
    let classIds = await ClassJoinedModel.distinct('classId', { userId: helper.getMongoId(user._id || user.id) });
    if(classIds.length === 0  && user.role !== ROLES.ADMIN ) {
      return {
        classes: [],
        pagination: {
          page: filter.page,
          limit: filter.limit,
          total: 0,
          totalPages: 0
        }
      };
    }
    if(user.role === ROLES.ADMIN ) {
       classIds = await ClassJoinedModel.distinct('classId', {});
    }

    // Thêm điều kiện lọc theo classIds
    query._id = { $in: classIds };

    // Lấy tổng số lớp để tính pagination
    const totalClasses = await ClassSchemaModel.countDocuments(query);
    
    // Lấy danh sách lớp với phân trang
    const classes = await ClassSchemaModel.find(query)
      .skip((filter.page - 1) * filter.limit)
      .limit(filter.limit)
      .sort({ createdAt: -1 });

    if (classes.length === 0) {
      return {
        classes: [],
        pagination: {
          page: filter.page,
          limit: filter.limit,
          total: totalClasses,
          totalPages: Math.ceil(totalClasses / filter.limit)
        }
      };
    }

    const classIdsFromResult = classes.map(cls => cls._id);

    // Lấy số lượng học sinh cho từng lớp
    const studentCountData = await ClassJoinedModel.aggregate([
      { 
        $match: { 
          classId: { $in: classIdsFromResult }, 
          role: ROLES.STUDENT 
        } 
      },
      {
        $group: {
          _id: '$classId',
          studentCount: { $sum: 1 }
        }
      }
    ]);

    // Tạo map để tra cứu nhanh
    const studentCountMap = {};
    studentCountData.forEach(item => {
      studentCountMap[item._id.toString()] = item.studentCount;
    });

    // Kết hợp dữ liệu
    const classesWithDetails = classes.map(cls => {
      const classIdStr = cls._id.toString();
      const studentCount = studentCountMap[classIdStr] || 0;

      return {
        _id: cls._id,
        name: cls.name,
        description: cls.description,
        status: cls.status,
        uniqueCode: cls.uniqueCode,
        createdBy: cls.createdBy,
        studentCount: studentCount,
        createdAt: cls.createdAt,
        updatedAt: cls.updatedAt
      };
    });

    return {
      classes: classesWithDetails,
      pagination: {
        page: filter.page,
        limit: filter.limit,
        total: totalClasses,
        totalPages: Math.ceil(totalClasses / filter.limit)
      }
    };

  } catch (error) {
    throw new Error(`Lỗi lấy danh sách lớp học: ${error.message}`);
  }
}

async function getAllClassesByAdmin(user, filter = {page : 1, limit: 10}) {
  try {
    const query = {
      $or: [
        { isDelete: { $exists: false } }, 
        { isDelete: false }
      ]
    };
    
    if(filter?.search) {
      query.name = { $regex: filter.search, $options: 'i' };
    }
    const classes = await ClassSchemaModel.find({ ...query }).skip((filter.page - 1) * filter.limit).limit(filter.limit);
    const classIds = classes.map(cls => cls._id);
    const teacherIds = await ClassJoinedModel.distinct('userId', { classId: { $in: classIds }, role: ROLES.TEACHER });
    const teachers = await User.find({ _id: { $in: teacherIds } }).select('_id name email');
    const classesWithTeachers = classes.map(cls => {
      const teacher = teachers.find(t => t._id.toString() === cls._id.toString());
      return { ...cls.toObject(), teacher};
    });
    return classesWithTeachers;
  } catch (error) {
    throw new Error(`Lỗi lấy danh sách lớp học: ${error.message}`);
  }
}

// Lấy thông tin toàn bộ lớp học với số lượng học sinh và tên người đứng lớp
async function getAllClassesWithDetails(filter = {page: 1, limit: 10}) {
  try {
    const query = {
      $or: [
        { isDelete: { $exists: false } }, 
        { isDelete: false }
      ]
    };
    
    if(filter?.search) {
      query.name = { $regex: filter.search, $options: 'i' };
    }

    // Lấy tổng số lớp để tính pagination
    const totalClasses = await ClassSchemaModel.countDocuments(query);
    
    // Lấy danh sách lớp với phân trang
    const classes = await ClassSchemaModel.find(query)
      .skip((filter.page - 1) * filter.limit)
      .limit(filter.limit)
      .sort({ createdAt: -1 });

    if (classes.length === 0) {
      return {
        classes: [],
        pagination: {
          page: filter.page,
          limit: filter.limit,
          total: totalClasses,
          totalPages: Math.ceil(totalClasses / filter.limit)
        }
      };
    }

    const classIds = classes.map(cls => cls._id);

    // Lấy thông tin giáo viên đứng lớp cho từng lớp
    const teacherData = await ClassJoinedModel.aggregate([
      { 
        $match: { 
          classId: { $in: classIds }, 
          role: ROLES.TEACHER 
        } 
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'teacherInfo'
        }
      },
      {
        $unwind: '$teacherInfo'
      },
      {
        $project: {
          classId: 1,
          teacherName: '$teacherInfo.name',
          teacherEmail: '$teacherInfo.email'
        }
      }
    ]);

    // Lấy số lượng học sinh cho từng lớp
    const studentCountData = await ClassJoinedModel.aggregate([
      { 
        $match: { 
          classId: { $in: classIds }, 
          role: ROLES.STUDENT 
        } 
      },
      {
        $group: {
          _id: '$classId',
          studentCount: { $sum: 1 }
        }
      }
    ]);

    // Tạo map để tra cứu nhanh
    const teacherMap = {};
    teacherData.forEach(item => {
      teacherMap[item.classId.toString()] = {
        name: item.teacherName,
        email: item.teacherEmail
      };
    });

    const studentCountMap = {};
    studentCountData.forEach(item => {
      studentCountMap[item._id.toString()] = item.studentCount;
    });

    // Kết hợp dữ liệu
    const classesWithDetails = classes.map(cls => {
      const classIdStr = cls._id.toString();
      const teacher = teacherMap[classIdStr] || { name: 'Chưa có', email: '' };
      const studentCount = studentCountMap[classIdStr] || 0;

      return {
        _id: cls._id,
        studentCount: studentCount,
        teacher: teacher,
       ...cls.toObject()
      };
    });

    return {
      classes: classesWithDetails,
      pagination: {
        page: filter.page,
        limit: filter.limit,
        total: totalClasses,
        totalPages: Math.ceil(totalClasses / filter.limit)
      }
    };

  } catch (error) {
    throw new Error(`Lỗi lấy danh sách lớp học chi tiết: ${error.message}`);
  }
}

// lấy thông tin chi tiết
async function getClassById(classId) {
  try {
    const classDoc = await ClassSchemaModel.findById(classId);
    if (!classDoc) {
      throw new Error('Lớp không tồn tại');
    }
    return classDoc;
  } catch (error) {
    throw new Error(`Lỗi lấy thông tin lớp: ${error.message}`);
  }
}

async function updateClass(classId, updateData) {
  try {
    const updatedClass = await ClassSchemaModel.findByIdAndUpdate(classId, updateData, { new: true, runValidators: true });
    if (!updatedClass) {
      throw new Error('Lớp không tồn tại');
    }
    return updatedClass;
  } catch (error) {
    throw new Error(`Lỗi cập nhật lớp: ${error.message}`);
  }
}

async function deleteClass(classId) {
  try {
    const classIdDb = helper.getMongoId(classId);
    const isClass = await ClassSchemaModel.findByIdAndUpdate({ _id: classIdDb }, { isDelete: true });
    if (!isClass) {
      throw new Error('Lớp không tồn tại');
    }
    // return await runInTransaction(async (session) => {
    //   // await ClassJoinedModel.deleteMany({ classIdDb }, { session });
    // });
    return { message: 'Lớp đã được xóa thành công' };
  } catch (error) {
    throw new Error(`Lỗi xóa lớp: ${error.message}`);
  }
}

async function joinClass(userId, classId, role = 'student') {
  try {
    const classDoc = await ClassSchemaModel.findById(classId);
    if (!classDoc) {
      throw new Error('Lớp không tồn tại');
    }
    if (classDoc.status === 'close' || classDoc.status === 'inactive') {
      throw new Error('Lớp đã đóng và không thể tham gia');
    }

    const existingJoin = await ClassJoinedModel.findOne({ userId, classId });
    if (existingJoin) {
      throw new Error('Người dùng đã tham gia lớp này');
    }

    await runInTransaction(async (session) => {
      const join = new ClassJoinedModel({ userId, classId, role });
      if(role === ROLES.STUDENT) {
        classDoc.countStudent += 1;
        await classDoc.save({ session });
      }
      await join.save({ session });
    });
    return { message: 'Tham gia lớp học thành công' };
  } catch (error) {
    throw new Error(`Lỗi tham gia lớp: ${error.message}`);
  }
}

async function getJoinedClasses(userId) {
  try {
    const joined = await ClassJoinedModel.distinct('classId', { userId });
    if(joined.length === 0) return [];
    const classes = await ClassSchemaModel.find({ _id: { $in: joined } });
    return classes;
  } catch (error) {
    throw new Error(`Error fetching joined classes: ${error.message}`);
  }
}

async function getClassMembers(classId) {
  try {
    const members = await ClassJoinedModel.distinct('userId', { classId, role: ROLES.STUDENT });
    return members.map(member => member.toString());
  } catch (error) {
    throw new Error(`Lỗi lấy thông tin thành viên lớp: ${error.message}`);
  }
}

async function getClassInfo(classId, user) {
  try {
    const classDoc = await getClassById(classId);
    const classIdDb = helper.getMongoId(classId);
    const myId = helper.getMongoId(user._id || user.id);

    if(user.role === ROLES.TEACHER || user.role === ROLES.ADMIN) {
      const studentIds = await ClassJoinedModel.distinct('userId', { classId: classIdDb, role: ROLES.STUDENT });
      const users = await User.find({ _id: { $in: studentIds } }).select('_id name email role');

      const [attendancesTotal, attendanceRecords] = await Promise.all([
        AttendanceClassModel.distinct(
          "sessionId",
          { classId: classIdDb }
        ),
        AttendanceClassModel.find({ classId: classIdDb, userId: { $in: studentIds } })
        .select({ userId: 1, timeAttendance: 1 })
        .sort({ createdAt: -1 })
      ]);

      const attendanceMap = {};
      attendanceRecords.forEach(r => {
        const uid = r.userId.toString();
        if (!attendanceMap[uid]) attendanceMap[uid] = [];
        attendanceMap[uid].push(r.timeAttendance);
      });

      const allGrades = await Grade.find({
        classId: classIdDb
      }).populate('studentId', 'name email');

      const gradeMap = {};
      allGrades.forEach(grade => {
        const studentId = grade.studentId._id.toString();
        gradeMap[studentId] = {
          attendance: grade.attendance || 0,
          homework: grade.homework || 0,
          midterm: grade.midterm || 0,
          final: grade.final || 0,
          letterGrade: grade.letterGrade || '',
          gpaValue: grade.gpaValue || 0,
          updatedAt: grade.updatedAt
        };
      });

      const studentsWithAttendance = users.map(u => {
        const uid = u._id.toString();
        const times = attendanceMap[uid] || [];
        const attendanceCount = times.length;
        const attendanceRate = attendancesTotal.length > 0 ? Number(((attendancesTotal.length / attendanceCount) * 100).toFixed(2)) : 0;
        const gradeData = gradeMap[uid] || {
          attendance: 0,
          homework: 0,
          midterm: 0,
          final: 0,
          letterGrade: '',
          gpaValue: 0,
          updatedAt: null
        };
        
        return {
          _id: u._id,
          name: u.name,
          email: u.email,
          role: u.role,
          attendanceCount,
          attendanceRate,
          attendanceTimes: times,
          gradeInfo: gradeData,
          attendanceTotal : attendancesTotal.length
        };
      });

      return { ...classDoc.toObject(), attendanceTotal: attendancesTotal.length, students: studentsWithAttendance };
    }
    
    // Student: lấy danh sách tất cả học sinh nhưng chỉ có dữ liệu điểm danh và điểm số của mình
    const studentIds = await ClassJoinedModel.distinct('userId', { classId: classIdDb, role: ROLES.STUDENT });
    const users = await User.find({ _id: { $in: studentIds } }).select('_id name email role');

    
    const [attendancesTotal, myRecords] = await Promise.all([
      AttendanceClassModel.distinct(
        "sessionId",
        { classId: classIdDb }
      ),
      AttendanceClassModel.find({ classId: classIdDb, userId: myId })
        .select({ timeAttendance: 1 })
        .sort({ createdAt: -1 })
    ]);
    
    const myAttendanceTimes = myRecords.map(r => r.timeAttendance);
    const myAttendanceCount = myAttendanceTimes.length;
    const myAttendanceRate = attendancesTotal.length > 0 ? Number(((myAttendanceCount / attendancesTotal.length) * 100).toFixed(2)) : 0;

    // Lấy điểm số của chính học sinh đó
    const myGrade = await Grade.findOne({
      classId: classIdDb,
      studentId: myId
    });

    // Map danh sách học sinh: chỉ có mình có dữ liệu điểm danh và điểm số, những người khác null
    const studentsWithAttendance = users.map(u => {
      const uid = u._id.toString();
      const isMe = uid === myId.toString();
      
      return {
        _id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        attendanceCount: isMe ? myAttendanceCount : [],
        attendanceRate: isMe ? myAttendanceRate : [],
        attendanceTotal: attendancesTotal.length,
        attendanceTimes: isMe ? myAttendanceTimes : [],
        gradeInfo: isMe ? (myGrade ? {
          attendance: myGrade.attendance || 0,
          homework: myGrade.homework || 0,
          midterm: myGrade.midterm || 0,
          final: myGrade.final || 0,
          letterGrade: myGrade.letterGrade || '',
          gpaValue: myGrade.gpaValue || 0,
          updatedAt: myGrade.updatedAt
        } : {
          attendance: 0,
          homework: 0,
          midterm: 0,
          final: 0,
          letterGrade: '',
          gpaValue: 0,
          updatedAt: null
        }) : {
          attendance: 0,
          homework: 0,
          midterm: 0,
          final: 0,
          letterGrade: '',
          gpaValue: 0,
          updatedAt: null
        }
      };
    });

    return { 
      ...classDoc.toObject(), 
      attendanceTotal: attendancesTotal.length,
      students: studentsWithAttendance
    };
  } catch (error) {
    throw new Error(`Lỗi lấy thông tin lớp: ${error.message}`);
  }
}

const getAttendanceData= async (classId, filter = {}) =>{
  try {
      const { limit = 20 } = filter;
      const classDoc = await getClassById(classId);
      
      const records = await AttendanceClassModel.find({ classId })
          .select({ userId: 1, timeAttendance: 1 })
          .sort({ createdAt: -1 })
          .limit(limit);
      console.log("records::", records);
      
      if (records.length === 0) return {
        classInfo: null,
        summaryData: [] ,
        detailData: null,
        total: 0
      };
      
      const userIds = await ClassJoinedModel.distinct('userId', { classId });
      const users = await User.find({ _id: { $in: userIds } })
          .select('_id name email');
      
      const attendanceCount = {};
      records.forEach(record => {
          const userId = record.userId.toString();
          attendanceCount[userId] = (attendanceCount[userId] || 0) + 1;
      });

      const totalRecords = records.length;
      
      const summaryData = users.map(user => {
          const userId = user._id.toString();
          const attended = attendanceCount[userId] || 0;
          const attendanceRate = totalRecords > 0
          ? ((attended / totalRecords) * 100).toFixed(2)
          : 0;
          
          return {
              name: user.name,
              email: user.email,
              attendanceCount: attended,
              absentCount: records.length - attended,
              attendanceRate: `${attendanceRate}%`,
          };
      });
      
      const detailData = records.map(record => {
          const user = users.find(u => u._id.toString() === record.userId.toString());
          return {
              name: user?.name || 'N/A',
              email: user?.email || 'N/A',
              timeAttendance: record.timeAttendance
          };
      }).sort((a, b) => {
          if (a.name !== b.name) {
              return a.name.localeCompare(b.name);
          }
          return a.email.localeCompare(b.email);
      });
      
      return {
          classInfo: classDoc,
          summaryData,
          detailData,
          total: totalRecords
      };
      
  } catch (error) {
      console.error('Error in getAttendanceData:', error);
      throw error;
  }
}


const exportAttendanceExcel = async function(classId, filter = {}) {
  try {
    const attendanceData = await getAttendanceData(classId, filter);
    
    if (!attendanceData || attendanceData?.summaryData?.length === 0) {
        throw new Error('Không có dữ liệu điểm danh');
    }
    
    const workbook = new ExcelJS.Workbook();
    
    // ============ SHEET 1: THỐNG KÊ ĐIỂM DANH ============
    const summarySheet = workbook.addWorksheet('Thống kê điểm danh');
    
    // Thêm thông tin lớp học
    const classInfoRow = summarySheet.addRow(['THÔNG TIN LỚP HỌC']);
    classInfoRow.font = { name: 'Times New Roman', size: 14, bold: true };
    classInfoRow.eachCell((cell) => {
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '4472C4' }
        };
        cell.font = { name: 'Times New Roman', size: 14, bold: true, color: { argb: 'FFFFFF' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    classInfoRow.height = 25;
    
    // Merge cell cho tiêu đề
    summarySheet.mergeCells('A1:E1');
    
    // Thông tin chi tiết lớp
    const classNameRow = summarySheet.addRow(['Tên lớp:', attendanceData.classInfo.name || '', '', '', '']);
    const totalSessionsRow = summarySheet.addRow(['Tổng số buổi học:', attendanceData.total, '', '', '']);
    
    [classNameRow, totalSessionsRow].forEach(row => {
        row.font = { name: 'Times New Roman', size: 12, bold: true };
        row.height = 20;
    });
    
    // Dòng trống
    summarySheet.addRow(['', '', '', '', '']);
    
    // Headers cho bảng thống kê
    const summaryHeaderRow = summarySheet.addRow([
        'Họ tên', 
        'Email', 
        'Số buổi điểm danh', 
        'Số buổi vắng', 
        'Tỉ lệ điểm danh (%)'
    ]);
    
    summaryHeaderRow.font = { name: 'Times New Roman', size: 12, bold: true };
    summaryHeaderRow.eachCell((cell) => {
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'c9daf8' }
        };
        cell.border = {
            top: { style: 'thin', color: { argb: '000000' } },
            left: { style: 'thin', color: { argb: '000000' } },
            bottom: { style: 'thin', color: { argb: '000000' } },
            right: { style: 'thin', color: { argb: '000000' } }
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    summaryHeaderRow.height = 30;
    
    // Thêm dữ liệu thống kê
    if (attendanceData.summaryData.length === 0) {
        const emptyRow = summarySheet.addRow(['', '', '', '', '']);
        emptyRow.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin', color: { argb: '000000' } },
                left: { style: 'thin', color: { argb: '000000' } },
                bottom: { style: 'thin', color: { argb: '000000' } },
                right: { style: 'thin', color: { argb: '000000' } }
            };
            cell.font = { name: 'Times New Roman', size: 12 };
            cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        });
    } else {
        attendanceData.summaryData.forEach((item) => {
            const rowData = [
                item.name,
                item.email,
                item.attendanceCount,
                item.absentCount,
                item.attendanceRate
            ];
            const row = summarySheet.addRow(rowData);
            
            row.eachCell((cell) => {
                cell.border = {
                    top: { style: 'thin', color: { argb: '000000' } },
                    left: { style: 'thin', color: { argb: '000000' } },
                    bottom: { style: 'thin', color: { argb: '000000' } },
                    right: { style: 'thin', color: { argb: '000000' } }
                };
                cell.font = { name: 'Times New Roman', size: 12 };
                cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
            });
            row.height = 25;
        });
    }
    
    // Auto width cho sheet 1
    summarySheet.columns.forEach((column) => {
        let maxLength = 0;
        column.eachCell({ includeEmpty: true }, (cell) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) maxLength = columnLength;
        });
        column.width = maxLength < 20 ? 20 : maxLength;
    });
    
    // ============ SHEET 2: CHI TIẾT ĐIỂM DANH ============
    const detailSheet = workbook.addWorksheet('Chi tiết điểm danh');
    
    // Header cho sheet 2
    const detailHeaderRow = detailSheet.addRow(['STT', 'Họ tên', 'Email', 'Thời gian điểm danh']);
    detailHeaderRow.font = { name: 'Times New Roman', size: 12, bold: true };
    detailHeaderRow.eachCell((cell) => {
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'c9daf8' }
        };
        cell.border = {
            top: { style: 'thin', color: { argb: '000000' } },
            left: { style: 'thin', color: { argb: '000000' } },
            bottom: { style: 'thin', color: { argb: '000000' } },
            right: { style: 'thin', color: { argb: '000000' } }
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    detailHeaderRow.height = 30;
    
    // Thêm dữ liệu chi tiết
    if (attendanceData.detailData.length === 0) {
        const emptyRow = detailSheet.addRow(['', '', '', '']);
        emptyRow.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin', color: { argb: '000000' } },
                left: { style: 'thin', color: { argb: '000000' } },
                bottom: { style: 'thin', color: { argb: '000000' } },
                right: { style: 'thin', color: { argb: '000000' } }
            };
            cell.font = { name: 'Times New Roman', size: 12 };
            cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        });
    } else {
        attendanceData.detailData.forEach((item, index) => {
            const timeFormatted = item.timeAttendance 
                ? new Date(item.timeAttendance).toLocaleString('vi-VN')
                : '';
            
            const rowData = [index + 1, item.name, item.email, timeFormatted];
            const row = detailSheet.addRow(rowData);
            
            row.eachCell((cell) => {
                cell.border = {
                    top: { style: 'thin', color: { argb: '000000' } },
                    left: { style: 'thin', color: { argb: '000000' } },
                    bottom: { style: 'thin', color: { argb: '000000' } },
                    right: { style: 'thin', color: { argb: '000000' } }
                };
                cell.font = { name: 'Times New Roman', size: 12 };
                cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
            });
            row.height = 25;
        });
    }
    
    // Auto width cho sheet 2
    detailSheet.columns.forEach((column) => {
        let maxLength = 0;
        column.eachCell({ includeEmpty: true }, (cell) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) maxLength = columnLength;
        });
        column.width = maxLength < 20 ? 20 : maxLength;
    });
    
    // Tạo file và lưu
    const className = (attendanceData.classInfo.name || 'Unknown').replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `Diem_danh_${className}_${new Date().getTime()}.xlsx`;
    const pathFile = path.resolve(__dirname, '../temp', fileName);
    
    // Đảm bảo thư mục temp tồn tại
    const tempDir = path.dirname(pathFile);
    if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
    }
    
    await workbook.xlsx.writeFile(pathFile);
    
    return {
        pathFile,
        fileName,
        data: attendanceData
    };
    
} catch (error) {
    console.error('Error in exportAttendanceExcel:', error);
    throw error;
}
}


function deleteFileSync(filePath) {
try {
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`Deleted temporary file: ${filePath}`);
    }
} catch (error) {
    console.error('Error deleting file:', error);
}
}


// ==================== ADMIN FUNCTIONS ====================

// Admin tạo lớp học
async function createClassByAdmin(classData) {
  try {
    // Validate input
    if (!classData.name || !classData.name.trim()) {
      throw new ApiError(400, 'Tên lớp học là bắt buộc');
    }

    if (!classData.teacherId) {
      throw new ApiError(400, 'ID giáo viên là bắt buộc');
    }

    // Kiểm tra tên lớp đã tồn tại chưa
    const existingClass = await ClassSchemaModel.findOne({ 
      $or: [
        { name: classData.name.trim() },
        { uniqueCode: classData.code }
      ],
      isDelete: false
    });
    
    if (existingClass) {
      throw new ApiError(409, 'Tên lớp học đã tồn tại trong hệ thống');
    }
    if(existingClass?.uniqueCode === classData.code) {
      console.log('Conflict code', existingClass?.uniqueCode, classData.code);
        throw new ApiError(409, 'Mã lớp học đã tồn tại trong hệ thống');
    }

    // Kiểm tra giáo viên có tồn tại không
    const teacher = await User.findById(classData.teacherId);
    if (!teacher) {
      throw new ApiError(404, 'Không tìm thấy giáo viên');
    }

    if (teacher.role !== ROLES.TEACHER) {
      throw new ApiError(400, 'Người dùng không phải là giáo viên');
    }

    return await runInTransaction(async (session) => {
      // Tạo lớp học
      const newClass = new ClassSchemaModel({
        name: classData.name.trim(),
        description: classData.description || '',
        uniqueCode: classData.code || helper.generaUniCode(10),
        createdBy: classData.teacherId,
        academicCredit: classData.academicCredit
      });
      
      await newClass.save({ session });

      // Thêm giáo viên vào lớp
      const teacherJoin = new ClassJoinedModel({
        userId: classData.teacherId,
        classId: newClass._id,
        role: ROLES.TEACHER
      });
      
      await teacherJoin.save({ session });

      return {
        _id: newClass._id,
        name: newClass.name,
        description: newClass.description,
        uniqueCode: newClass.uniqueCode,
        status: newClass.status,
        createdBy: newClass.createdBy,
        teacher: {
          _id: teacher._id,
          name: teacher.name,
          email: teacher.email
        },
        createdAt: newClass.createdAt
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi tạo lớp học: ${error.message}`);
  }
}

// Admin thêm giáo viên vào lớp
async function addTeacherToClass(classId, teacherId) {
  try {
    // Validate input
    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!teacherId) {
      throw new ApiError(400, 'ID giáo viên không hợp lệ');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: false
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Kiểm tra giáo viên có tồn tại không
    const teacher = await User.findById(teacherId);
    if (!teacher) {
      throw new ApiError(404, 'Không tìm thấy giáo viên');
    }

    if (teacher.role !== ROLES.TEACHER) {
      throw new ApiError(400, 'Người dùng không phải là giáo viên');
    }

    // Kiểm tra giáo viên đã tham gia lớp chưa
    const existingJoin = await ClassJoinedModel.findOne({
      userId: teacherId,
      classId: classId,
      role: ROLES.TEACHER
    });

    if (existingJoin) {
      throw new ApiError(409, 'Giáo viên đã tham gia lớp học này');
    }

    // Kiểm tra lớp đã có giáo viên chưa (nếu cần giới hạn 1 giáo viên/lớp)
    const existingTeacher = await ClassJoinedModel.findOne({
      classId: classId,
      role: ROLES.TEACHER
    });

    if (existingTeacher) {
      throw new ApiError(409, 'Lớp học đã có giáo viên phụ trách');
    }

    return await runInTransaction(async (session) => {
      const teacherJoin = new ClassJoinedModel({
        userId: teacherId,
        classId: classId,
        role: ROLES.TEACHER
      });

      await teacherJoin.save({ session });

      return {
        message: 'Thêm giáo viên vào lớp thành công',
        data: {
          classId: classId,
          teacherId: teacherId,
          teacherName: teacher.name,
          teacherEmail: teacher.email
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi thêm giáo viên vào lớp: ${error.message}`);
  }
}

// Admin thêm học sinh vào lớp
async function addStudentToClass(classId, studentId) {
  try {
    // Validate input
    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!studentId) {
      throw new ApiError(400, 'ID học sinh không hợp lệ');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Kiểm tra trạng thái lớp học
    if (classDoc.status === 'close') {
      throw new ApiError(400, 'Lớp học đã đóng, không thể thêm học sinh');
    }

    // Kiểm tra học sinh có tồn tại không
    const student = await User.findById(studentId);
    if (!student) {
      throw new ApiError(404, 'Không tìm thấy học sinh');
    }

    if (student.role !== ROLES.STUDENT) {
      throw new ApiError(400, 'Người dùng không phải là học sinh');
    }

    // Kiểm tra học sinh đã tham gia lớp chưa
    const existingJoin = await ClassJoinedModel.findOne({
      userId: studentId,
      classId: classId
    });

    if (existingJoin) {
      throw new ApiError(409, 'Học sinh đã tham gia lớp học này');
    }

    return await runInTransaction(async (session) => {
      // Thêm học sinh vào lớp
      const studentJoin = new ClassJoinedModel({
        userId: studentId,
        classId: classId,
        role: ROLES.STUDENT
      });

      await studentJoin.save({ session });

      // Cập nhật số lượng học sinh
      classDoc.countStudent += 1;
      await classDoc.save({ session });

      return {
        message: 'Thêm học sinh vào lớp thành công',
        data: {
          classId: classId,
          studentId: studentId,
          studentName: student.name,
          studentEmail: student.email,
          newStudentCount: classDoc.countStudent
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi thêm học sinh vào lớp: ${error.message}`);
  }
}

// Admin thêm nhiều học sinh vào lớp cùng lúc
async function addMultipleStudentsToClass(classId, studentIds) {
  try {
    // Validate input
    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      throw new ApiError(400, 'Danh sách ID học sinh không hợp lệ');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    if (classDoc.status === 'close') {
      throw new ApiError(400, 'Lớp học đã đóng, không thể thêm học sinh');
    }

    // Kiểm tra tất cả học sinh có tồn tại không
    const students = await User.find({
      _id: { $in: studentIds },
      role: ROLES.STUDENT
    });

    if (students.length !== studentIds.length) {
      const foundIds = students.map(s => s._id.toString());
      const notFoundIds = studentIds.filter(id => !foundIds.includes(id));
      throw new ApiError(404, `Không tìm thấy học sinh với ID: ${notFoundIds.join(', ')}`);
    }

    // Kiểm tra học sinh nào đã tham gia lớp
    const existingJoins = await ClassJoinedModel.find({
      userId: { $in: studentIds },
      classId: classId
    });

    if (existingJoins.length > 0) {
      const alreadyJoinedIds = existingJoins.map(join => join.userId.toString());
      throw new ApiError(409, `Các học sinh đã tham gia lớp: ${alreadyJoinedIds.join(', ')}`);
    }

    return await runInTransaction(async (session) => {
      // Tạo danh sách join records
      const joinRecords = studentIds.map(studentId => ({
        userId: studentId,
        classId: classId,
        role: ROLES.STUDENT
      }));

      // Thêm tất cả học sinh vào lớp
      await ClassJoinedModel.insertMany(joinRecords, { session });

      // Cập nhật số lượng học sinh
      classDoc.countStudent += studentIds.length;
      await classDoc.save({ session });

      return {
        message: `Thêm ${studentIds.length} học sinh vào lớp thành công`,
        data: {
          classId: classId,
          addedStudents: students.map(s => ({
            _id: s._id,
            name: s.name,
            email: s.email
          })),
          newStudentCount: classDoc.countStudent
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi thêm nhiều học sinh vào lớp: ${error.message}`);
  }
}

// Admin xóa học sinh khỏi lớp
async function removeStudentFromClass(classId, studentId) {
  try {
    // Validate input
    if (!classId ) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!studentId) {
      throw new ApiError(400, 'ID học sinh không hợp lệ');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Kiểm tra học sinh có tham gia lớp không
    const existingJoin = await ClassJoinedModel.findOne({
      userId: studentId,
      classId: classId,
      role: ROLES.STUDENT
    });

    if (!existingJoin) {
      throw new ApiError(404, 'Học sinh không tham gia lớp học này');
    }

    return await runInTransaction(async (session) => {
      // Xóa học sinh khỏi lớp
      await ClassJoinedModel.deleteOne({
        userId: studentId,
        classId: classId,
        role: ROLES.STUDENT
      }, { session });

      // Cập nhật số lượng học sinh
      classDoc.countStudent = Math.max(0, classDoc.countStudent - 1);
      await classDoc.save({ session });

      return {
        message: 'Xóa học sinh khỏi lớp thành công',
        data: {
          classId: classId,
          studentId: studentId,
          newStudentCount: classDoc.countStudent
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi xóa học sinh khỏi lớp: ${error.message}`);
  }
}

// ==================== MANUAL ATTENDANCE FUNCTIONS ====================

// Giáo viên điểm danh thủ công cho học sinh
async function manualAttendanceByTeacher(classId, attendanceData, teacherId) {
  try {
    // Validate input
    if (!classId) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!attendanceData || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      throw new ApiError(400, 'Dữ liệu điểm danh không hợp lệ');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Kiểm tra giáo viên có quyền truy cập lớp không
    const teacherAccess = await ClassJoinedModel.findOne({
      userId: teacherId,
      classId: classId,
      role: ROLES.TEACHER
    });

    if (!teacherAccess) {
      throw new ApiError(403, 'Bạn không có quyền truy cập lớp học này');
    }

    // Validate từng bản ghi điểm danh
    const studentIds = [];
    const validAttendanceData = [];

    for (const record of attendanceData) {
      if (!record.studentId) {
        throw new ApiError(400, 'ID học sinh là bắt buộc');
      }

      if (!record.timeAttendance) {
        throw new ApiError(400, 'Thời gian điểm danh là bắt buộc');
      }

      // Kiểm tra học sinh có trong lớp không
      const studentInClass = await ClassJoinedModel.findOne({
        userId: record.studentId,
        classId: classId,
        role: ROLES.STUDENT
      });

      if (!studentInClass) {
        throw new ApiError(400, `Học sinh với ID ${record.studentId} không có trong lớp học này`);
      }

      studentIds.push(record.studentId);
      validAttendanceData.push({
        classId: classId,
        userId: record.studentId,
        type: record.type || 'active',
        sessionId: `manual_teacher_${record.timeAttendance}`,
        timeAttendance: new Date(record.timeAttendance)
      });
    }

    return await runInTransaction(async (session) => {
      // Tạo bản ghi điểm danh
      const attendanceRecords = await AttendanceClassModel.insertMany(validAttendanceData, { session });

      // Lấy thông tin học sinh đã điểm danh
      const students = await User.find({ _id: { $in: studentIds } })
        .select('_id name email');

      const result = attendanceRecords.map(record => {
        const student = students.find(s => s._id.toString() === record.userId.toString());
        return {
          _id: record._id,
          studentId: record.userId,
          studentName: student?.name || 'N/A',
          studentEmail: student?.email || 'N/A',
          timeAttendance: record.timeAttendance,
          type: record.type,
          sessionId: record.sessionId
        };
      });

      return {
        message: `Điểm danh thủ công thành công cho ${result.length} học sinh`,
        data: {
          classId: classId,
          attendanceRecords: result,
          totalRecords: result.length
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi điểm danh thủ công: ${error.message}`);
  }
}

// Admin điểm danh thủ công cho học sinh
async function manualAttendanceByAdmin(classId, attendanceData) {
  try {
    // Validate input
    if (!classId) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    if (!attendanceData || !Array.isArray(attendanceData) || attendanceData.length === 0) {
      throw new ApiError(400, 'Dữ liệu điểm danh không hợp lệ');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Validate từng bản ghi điểm danh
    const studentIds = [];
    const validAttendanceData = [];
    for (const record of attendanceData) {
      if (!record.studentId) {
        throw new ApiError(400, 'ID học sinh là bắt buộc');
      }

      if (!record.timeAttendance) {
        throw new ApiError(400, 'Thời gian điểm danh là bắt buộc');
      }

      // Kiểm tra học sinh có trong lớp không
      const studentInClass = await ClassJoinedModel.findOne({
        userId: record.studentId,
        classId: classId,
        role: ROLES.STUDENT
      });

      if (!studentInClass) {
        throw new ApiError(400, `Học sinh với ID ${record.studentId} không có trong lớp học này`);
      }

      studentIds.push(record.studentId);
      validAttendanceData.push({
        classId: classId,
        userId: record.studentId,
        type: record.type || 'active',
        sessionId: `admin-attendance-${record.timeAttendance}`,
        timeAttendance: new Date(record.timeAttendance)
      });
    }

    return await runInTransaction(async (session) => {
      // Tạo bản ghi điểm danh
      const attendanceRecords = await AttendanceClassModel.insertMany(validAttendanceData, { session });

      // Lấy thông tin học sinh đã điểm danh
      const students = await User.find({ _id: { $in: studentIds } })
        .select('_id name email');

      const result = attendanceRecords.map(record => {
        const student = students.find(s => s._id.toString() === record.userId.toString());
        return {
          _id: record._id,
          studentId: record.userId,
          studentName: student?.name || 'N/A',
          studentEmail: student?.email || 'N/A',
          timeAttendance: record.timeAttendance,
          type: record.type,
          sessionId: record.sessionId
        };
      });

      return {
        message: `Admin điểm danh thủ công thành công cho ${result.length} học sinh`,
        data: {
          classId: classId,
          attendanceRecords: result,
          totalRecords: result.length
        }
      };
    });

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi admin điểm danh thủ công: ${error.message}`);
  }
}

// Lấy danh sách học sinh trong lớp để điểm danh thủ công
async function getStudentsForManualAttendance(classId, user) {
  try {
    if (!classId) {
      throw new ApiError(400, 'ID lớp học không hợp lệ');
    }

    // Kiểm tra lớp học có tồn tại không
    const classDoc = await ClassSchemaModel.findOne({
      _id: classId,
      isDelete: { $ne: true }
    });

    if (!classDoc) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Kiểm tra quyền truy cập
    if (user.role === ROLES.TEACHER) {
      const teacherAccess = await ClassJoinedModel.findOne({
        userId: user._id || user.id,
        classId: classId,
        role: ROLES.TEACHER
      });

      if (!teacherAccess) {
        throw new ApiError(403, 'Bạn không có quyền truy cập lớp học này');
      }
    } else if (user.role !== ROLES.ADMIN) {
      throw new ApiError(403, 'Bạn không có quyền truy cập');
    }

    // Lấy danh sách học sinh trong lớp
    const studentIds = await ClassJoinedModel.distinct('userId', {
      classId: classId,
      role: ROLES.STUDENT
    });

    if (studentIds.length === 0) {
      return {
        message: 'Lớp học chưa có học sinh nào',
        data: {
          students: [],
          totalStudents: 0
        }
      };
    }

    const students = await User.find({ _id: { $in: studentIds } })
      .select('_id name email')
      .sort({ name: 1 });

    return {
      message: 'Lấy danh sách học sinh thành công',
      data: {
        students: students,
        totalStudents: students.length,
        classInfo: {
          _id: classDoc._id,
          name: classDoc.name,
          description: classDoc.description
        }
      }
    };

  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, `Lỗi lấy danh sách học sinh: ${error.message}`);
  }
}

module.exports = {
  createClass,
  getAllClasses,
  getClassById,
  updateClass,
  deleteClass,
  joinClass,
  getJoinedClasses,
  getClassMembers,
  getClassInfo,
  exportAttendanceExcel,
  deleteFileSync,
  getAllClassesByAdmin,
  getAllClassesWithDetails,
  // Admin functions
  createClassByAdmin,
  addTeacherToClass,
  addStudentToClass,
  addMultipleStudentsToClass,
  removeStudentFromClass,
  // Manual attendance functions
  manualAttendanceByTeacher,
  manualAttendanceByAdmin,
  getStudentsForManualAttendance
};