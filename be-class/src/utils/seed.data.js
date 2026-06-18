const { ClassJoinedModel, ClassSchemaModel, AttendanceClassModel } = require('../Model/Class'); // Đường dẫn tới model Class
const User = require('../Model/User'); // Đường dẫn tới model User
const bcrypt = require("bcrypt");
const { ROLES } = require('./constants');
const QRCode = require('qrcode'); 
const { helper } = require('./fun');
const { QrModel, qrHistoryModel } = require('../Model/QR');

const seedData = async () => {
  // Xóa toàn bộ dữ liệu cũ
  await User.deleteMany({});
  await ClassSchemaModel.deleteMany({});
  await ClassJoinedModel.deleteMany({});

  // Tạo 5 lớp học với mô tả tiếng Việt
  const classes = [];
  for (let i = 1; i <= 5; i++) {
    const newClass = await ClassSchemaModel.create({
      name: `Lớp ${i}`,
      description: `Đây là mô tả cho Lớp ${i}. Lớp này bao gồm các chủ đề quan trọng và kiến thức thực tiễn.`,
      status: 'open',
      uniqueCode: helper.generaUniCode(10), // Mã lớp ngẫu nhiên 10 ký tự
      academicCredit: 3,
    });
    classes.push(newClass);
  }
  console.log('✅ 5 lớp học đã được tạo thành công.');

  // Tạo 30 người dùng với mật khẩu '123456'
  const users = [];
  for (let i = 1; i <= 30; i++) {
    const newUser = await User.create({
      name: `Nguyễn Học Viên ${i}`,
      email: `user${i}@gmail.com`,
      password: bcrypt.hashSync('123456', 10),
      role: ROLES.STUDENT,
    });
    users.push(newUser);
  }
  console.log('✅ 30 học viên đã được tạo thành công.');

  // Tạo 5 giáo viên (mỗi lớp 1 giáo viên)
  const teachers = [];
  for (let i = 1; i <= 5; i++) {
    const teacher = await User.create({
      name: `Nguyễn Giáo Viên ${i}`,
      email: `giaovien${i}@gmail.com`,
      password: bcrypt.hashSync('123456', 10),
      role: ROLES.TEACHER,
    });
    teachers.push(teacher);

    // Gán giáo viên cho lớp
    await ClassJoinedModel.create({
      userId: teacher._id,
      classId: classes[i - 1]._id,
      role: ROLES.TEACHER,
    });

    await ClassSchemaModel.findByIdAndUpdate(classes[i - 1]._id, {
      createdBy: teacher._id
    });

  }
  console.log('✅ 5 giáo viên đã được tạo và gán vào lớp.');

  // Gán ngẫu nhiên học viên vào lớp
  // Điều kiện:
  // - Mỗi lớp có từ 10-20 học viên
  // - Mỗi học viên ở 1-3 lớp ngẫu nhiên
  for (const cls of classes) {
    const numStudents = Math.floor(Math.random() * 11) + 10; // Từ 10-20 học viên
    const shuffledUsers = users.sort(() => 0.5 - Math.random()); // Trộn danh sách học viên
    const selectedStudents = shuffledUsers.slice(0, numStudents);

    for (const student of selectedStudents) {
      await ClassJoinedModel.create({
        userId: student._id,
        classId: cls._id,
        role: ROLES.STUDENT,
      });
``
      await ClassSchemaModel.findByIdAndUpdate(cls._id, {
        $inc: { countStudent: 1 } // Tăng số lượng học viên trong lớp
      });
    }
  }

  // Đảm bảo mỗi học viên cũng có thể ở 1-3 lớp ngẫu nhiên
  for (const student of users) {
    const numExtraClasses = Math.floor(Math.random() * 3) + 1; // 1-3 lớp
    const shuffledClasses = classes.sort(() => 0.5 - Math.random());
    const extraClasses = shuffledClasses.slice(0, numExtraClasses);

    for (const cls of extraClasses) {
      // Kiểm tra học viên chưa có trong lớp này để tránh trùng
      const exists = await ClassJoinedModel.findOne({ userId: student._id, classId: cls._id });
      if (!exists) {
        await ClassJoinedModel.create({
          userId: student._id,
          classId: cls._id,
          role: ROLES.STUDENT,
        });
      }
    }
  }

  console.log('✅ Học viên đã được gán vào các lớp thành công.');
};

const seedExport = async () => {
  try {
    // 1. Tạo lớp "Hệ thống thông tin"
    let myClass = await ClassSchemaModel.findOne({ name: "Hệ thống thông tin" });
    if (!myClass) {
      myClass = await ClassSchemaModel.create({
        name: "Hệ thống thông tin",
        description: "Lớp học hệ thống thông tin",
        status: "open",
        uniqueCode: "HTTT001",
        academicCredit: 3,
      });
    }

    // 2. Lấy 20 user random
    const users = await User.aggregate([{ $sample: { size: 20 } }]);
    console.log("Selected users:", users.length);

    // 3. Add vào ClassJoined
    for (const u of users) {
      await ClassJoinedModel.updateOne(
        { userId: u._id, classId: myClass._id },
        { $set: { role: "student" } },
        { upsert: true }
      );
    }

    // 4. Tạo QR code cho 4 ngày điểm danh
    const sessions = ["S1", "S2", "S3", "S4"]; // sessionId giả định
    for (let i = 0; i < sessions.length; i++) {
      const sessionId = sessions[i];
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // hết hạn sau 1h

      // Tạo QR
      const newQr = new QrModel({
        content: `QR điểm danh buổi ${i + 1}`,
        qrImage: "",
        status: "active",
        expiresAt,
        sessionId,
        type: "attendance",
        createdByUserId: users[0]._id, // giả sử user đầu tiên tạo
        classId: myClass._id,
      });

      // Tạo ảnh QR
      const qrImage = await QRCode.toDataURL(
        `http://localhost:4002/qr?qrId=${String(newQr._id)}&classId=${String(myClass._id)}&type=attendance&sessionId=${sessionId}`
      );
      newQr.qrImage = qrImage;
      await newQr.save();

      // Random user điểm danh
      const randomUsers = users.filter(() => Math.random() > 0.3); // ~70% điểm danh
      for (const u of randomUsers) {
        // QrHistory
        await qrHistoryModel.create({
          userId: u._id,
          classId: myClass._id,
          qrId: newQr._id,
          type: "attendance",
          sessionId,
        });

        // AttendanceClass
        await AttendanceClassModel.create({
          classId: myClass._id,
          userId: u._id,
          type: "active",
          qrId: newQr._id,
          sessionId,
          timeAttendance: new Date(),
        });
      }

      console.log(`Buổi ${i + 1}: ${randomUsers.length}/${users.length} user điểm danh`);
    }

    console.log("Seed dữ liệu thành công ✅");
  } catch (err) {
    console.error("Seed error:", err);
  }
};

// // Chạy hàm seed
// seedData().catch((error) => {
//   console.error('❌ Lỗi khi seed dữ liệu:', error);
// });

const seedAdmin = async () => {
  try {
    const admin = await User.findOne({ role: ROLES.ADMIN });
    if (!admin) {
      const admin = await User.create({
        email: 'admin@gmail.com',
        name: 'admin',
        password: bcrypt.hashSync('123456', 10),
        role: ROLES.ADMIN,
      });
      console.log('Admin created:', admin);
    }
  } catch (err) {
    console.error('Seed error:', err);
  }
}
module.exports = { seedData , seedExport, seedAdmin };
