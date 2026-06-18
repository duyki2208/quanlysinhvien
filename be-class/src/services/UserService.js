const User = require("../Model/User");
const { ClassSchemaModel, ClassJoinedModel, AttendanceClassModel } = require("../Model/Class");
const { qrHistoryModel } = require("../Model/QR");
const bcrypt = require("bcrypt");
const {
  generalAccessToken,
  generalRefreshToken,
  createTokenPair
} = require("../services/JwtService");
const { generateKeyPair } = require("../utils/generateKeyPair");
const { STATUS_RESPONSE, ROLES } = require("../utils/constants");
const { helper } = require("../utils/fun");
const { triggerWs } = require("../websocket");
const { sendMailForgotPassword } = require("./EmailService");
const { cacheHelper } = require("../utils/redis");
const EmailModel = require("../Model/Notification");
const Grade = require("../Model/Grade");
const { runInTransaction } = require('../../db');

const createUser = newUser => {
  return new Promise(async (resolve, reject) => {
    const {  email, password, name, role} = newUser;
    try {
      if(!email || !password || !name || !role) {
        return reject({
          status: STATUS_RESPONSE.BAD_REQUEST,  
          message: "Vui lòng nhập đầy đủ thông tin",
        });
      }

      const checkUser = await User.findOne({
        email: email,
      });
      if (checkUser !== null) {
        reject({
          status: STATUS_RESPONSE.BAD_REQUEST,
          message: "Email đã sử dụng",
        });
      }
      const hashPassword = bcrypt.hashSync(password, 10);
      const createdUser = await User.create({
        email,
        name, role,
        password: hashPassword,
      });
    
      if (createdUser) {
        resolve({
          status: STATUS_RESPONSE.OK,
          message: "SUCCESS",
          data: {
            id: createdUser.id,
            email: createdUser.email,
            createdAt: createdUser.createdAt,
          },
        });
      }
    } catch (e) {
      reject(e);
    }
  });
};

const loginUser = userLogin => {
  return new Promise(async (resolve, reject) => {
    const { email, password } = userLogin;
    try {
      const checkUser = await User.findOne({
        email: email,
      });

      if (checkUser === null) {
        reject({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: "Tài khoản không tồn tại",
        });
      }
      const comparePassword = bcrypt.compareSync(password, checkUser.password);

      if (!comparePassword) {
        reject({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: "Vui lòng kiểm tra lại mật khẩu",
        });
      }

      const tokens = await createTokenPair({
        id: checkUser.id,
        email: checkUser.email,
        role: checkUser.role,
        name: checkUser.name
      }, process.env.PRIVATE_KEY);
      
      delete checkUser.password;

      resolve({
        status: STATUS_RESPONSE.OK,
        message: "SUCCESS",
        tokens,
        data: checkUser,
      });
    } catch (e) {
      reject(e);
    }
  });
};

const updateUser = (id, data) => {
  return new Promise(async (resolve, reject) => {
    try {
      const checkUser = await User.findOne({
        _id: id,
      });
      if (checkUser === null) {
        resolve({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: "Tài khoản không tồn tại",
        });
      }
      if (data.email && data.email === checkUser.email) {
        delete data.email; // Không cần update email nếu không đổi
      }
      
      const updatedUser = await User.findByIdAndUpdate(id, data, { new: true });
      delete updatedUser.password;
      await updatedUser.save();
      resolve({
        status: STATUS_RESPONSE.OK,
        message: `"Cập nhật ${updatedUser.name} thành công"`,
        data: updatedUser,
      });
    } catch (e) {
      reject(e);
    }
  });
};

const deleteUser = id => {
  return new Promise(async (resolve, reject) => {
    try {
      const user = await User.findOne({
        _id: id,
      });
      if (user === null) {
        resolve({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: "Tài khoản không tồn tại",
        });
      }
      return await runInTransaction(async (session) => {
        if(user.role === ROLES.TEACHER) {
          await ClassJoinedModel.updateMany({ userId: helper.getMongoId(id), role: ROLES.TEACHER }, { $unset: { teacherId: 1 } }, { session });``
          await ClassSchemaModel.updateMany({ createdBy: helper.getMongoId(id) , isDelete: false }, { $unset: { createdBy: 1 } }, { session });
          
        } else if(user.role === ROLES.STUDENT) {
          await AttendanceClassModel.deleteMany({ userId: helper.getMongoId(id) }, { $unset: { createdBy: 1 } }, { session });
          await ClassJoinedModel.deleteMany({ userId: helper.getMongoId(id), role: ROLES.STUDENT }, { session });
          await Grade.deleteMany({ studentId: helper.getMongoId(id) }, { session });
        }
  
        await User.deleteOne({_id: id });
  
        resolve({
          status: STATUS_RESPONSE.OK,
          message: "Xóa tài khoản thành công",
          data: user
        });
      })
    } catch (e) {
      reject(e);
    }
  });
};

const deleteManyUser = ids => {
  return new Promise(async (resolve, reject) => {
    try {
      await User.deleteMany({ _id: ids });
      resolve({
        status: STATUS_RESPONSE.OK,
        message: "Xóa tài khoản thành công",
      });
    } catch (e) {
      reject(e);
    }
  });
};

const getAllUser = (page, limit) => {
  return new Promise(async (resolve, reject) => {
    try {
      const skip = (page - 1) * limit;

      const allUser = await User.find()
        .sort({ createdAt: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit);

      const totalPages = Math.ceil((await User.countDocuments()) / limit);

      resolve({
        status: STATUS_RESPONSE.OK,
        message: "Success",
        data: allUser,
        total: allUser.length,
        page: page,
        limit: limit,
        totalPages: totalPages,
      });
    } catch (e) {
      reject(e);
    }
  });
};

const getDetailsUser = id => {
  return new Promise(async (resolve, reject) => {
    try {
      const user = await User.findById({
        _id: helper.getMongoId(id),
      });
      if (user === null) {
        resolve({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: "Tài khoản không tồn tại",
        });
      }
      resolve({
        status: STATUS_RESPONSE.OK,
        message: "Success",
        data: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          createdAt: user.createdAt,
        },
      });
    } catch (e) {
      reject(e);
    }
  });
};

const checkEmailInData = email => {
  return new Promise(async (resolve, reject) => {
    try {
      const user = await User.findOne({
        email: email,
      });

      if (user === null) {
        resolve({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: "Tài khoản không tồn tại",
        });
      }
      const access_token = await generalAccessToken({
        email: user.email,
      });

      const refresh_token = await generalRefreshToken({
        email: user.email,
      });

      resolve({
        status: 200,
        message: "Success",
        data: { refresh_token, access_token, user },
      });
    } catch (e) {
      reject(e);
    }
  });
};
const findUserById = async (id) => {
  try {
    const user = await User.findById(id);
    return user;
  } catch (error) {
    throw error;
  }
};


const requestForgotPasswordOTP = email => {
  return new Promise(async (resolve, reject) => {
    try {
      const user = await User.findOne({email});
      if (!user) {
        return reject({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: `Tài khoản ${email} không tồn tại`,
        });
      }
      
      // tạo mã otp
      const otp = await helper.requestOTP(`forgot_password_${email}`);
      if(!otp.isSend) await sendMailForgotPassword(user, otp.code);
      
      resolve({
        status: STATUS_RESPONSE.OK,
        message: "Yêu cầu đổi mật khẩu thành công",
        data: {
          ttlPerSeconds: otp.ttlPerSeconds,
          email
        },
      });
    } catch (e) {
      console.log("Forgot password error: ", e);
      reject(e);
    }
  });
};

const confirmForgotPasswordOTP = (email, code) => {
  return new Promise(async (resolve, reject) => {
    try {
        const cacheCode = await cacheHelper.getKey(`forgot_password_${email}`);
        if (!cacheCode) reject("Mã bạn nhập không tồn tại hoặc đã hết hạn");
        if (code !== cacheCode) return reject("Mã bạn nhập không chính xác");
        await cacheHelper.setKeyValueExpire(`password_can_changed_${email}`, 'true', 5 * 60);
        await cacheHelper.delKey(`forgot_password_${email}`);
        resolve({
          status: STATUS_RESPONSE.OK,
          message: "Xác thực OTP thành công",
          data: {
            email
          },
        });
    } catch (e) {
      console.log("Forgot password error: ", e);
      reject(e);
    }
  });
};

const forgotPassword = (email, password) => {
  return new Promise(async (resolve, reject) => {
    try {
      const passwordCanBeChanged = await cacheHelper.getKey(`password_can_changed_${email}`);

      if (!passwordCanBeChanged) {
        resolve({
          status: STATUS_RESPONSE.NOT_FOUND,
          message: "Thời hạn đổi mật khẩu đã hết hạn",
        });
    }
       await User.updateOne({ email }, { $set: { password: bcrypt.hashSync(password, 10) } }, { new: true });
      await cacheHelper.delKey(`password_can_changed_${email}`);

      resolve({
        status: STATUS_RESPONSE.OK,
        message: "Đổi mật khẩu thành công",
      });
    } catch (e) {
      console.log("Forgot password error: ", e);
      reject(e);
    }
  });
};



const sendMailThanh = (from,to,content) => {
  return new Promise(async (resolve, reject) => {
    try {

      const isExist = await EmailModel.findOne({
        from,
        to,
        message: content,
        createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) }
      });
      if (isExist) {
        return resolve({
          message: "Đã gửi email trước đó, vui lòng đợi 10 phút để gửi lại",
        });
      }


      const emailSent = await sendMailChoThanh(from, to, content);

      if (!emailSent) return false;

      const record = await EmailModel.create({
        from,
        to,
        message: content,
      });

      console.log("Email record created: ", record);
      

      return true 

    } catch (e) {
      console.log("Forgot password error: ", e);
      reject(e);
    }
  });
};


module.exports = {
  createUser,
  loginUser,
  updateUser,
  deleteUser,
  getAllUser,
  getDetailsUser,
  deleteManyUser,
  checkEmailInData,
  findUserById,
  forgotPassword,
  requestForgotPasswordOTP,
  confirmForgotPasswordOTP,
  sendMailThanh,
  // Admin services
  adminListStudents: (page, limit, search) => {
    return new Promise(async (resolve, reject) => {
      try {
        const query = { role: ROLES.STUDENT };
        if (search) {
          query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } }
          ];
        }
        const skip = (page - 1) * limit;
        const [items, total] = await Promise.all([
          User.find(query)
            .select("_id name email role createdAt")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
          User.countDocuments(query)
        ]);
        resolve({
          status: STATUS_RESPONSE.OK,
          data: items.map(u => ({ id: u._id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt })),
          pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
      } catch (e) { reject(e); }
    });
  },

  adminListTeachers: (page, limit, search) => {
    return new Promise(async (resolve, reject) => {
      try {
        const query = { role: ROLES.TEACHER };
        if (search) {
          query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } }
          ];
        }
        const skip = (page - 1) * limit;
        const [items, total] = await Promise.all([
          User.find(query)
            .select("_id name email role createdAt")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
          User.countDocuments(query)
        ]);
        resolve({
          status: STATUS_RESPONSE.OK,
          data: items.map(u => ({ id: u._id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt })),
          pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
      } catch (e) { reject(e); }
    });
  },

  adminGetStudentDetail: (studentId) => {
    return new Promise(async (resolve, reject) => {
      try {
        const user = await User.findById(studentId).select("_id name email role");
        if (!user || user.role !== ROLES.STUDENT) {
          return resolve({ status: STATUS_RESPONSE.NOT_FOUND, message: "Học sinh không tồn tại" });
        }
        const joinedClassIds = await ClassJoinedModel.distinct('classId', { userId: helper.getMongoId(studentId), role: ROLES.STUDENT });
        if (joinedClassIds.length === 0) {
          return resolve({
            status: STATUS_RESPONSE.OK,
            data: {
              id: user._id,
              name: user.name,
              email: user.email,
              role: user.role,
              classes: [],
              summary: { totalClasses: 0, averagePercent: 0 }
            }
          });
        }
        const classes = await ClassSchemaModel.find({ _id: { $in: joinedClassIds } , isDelete: false }).select("_id name");
        const perClassData = await Promise.all(classes.map(async (c) => {
          const [attended, total] = await Promise.all([
            AttendanceClassModel.countDocuments({ classId: c._id, userId: helper.getMongoId(studentId) }),
            qrHistoryModel.countDocuments({ classId: c._id, type: 'attendance' })
          ]);
          const percent = total > 0 ? Math.round((attended / total) * 10000) / 100 : 0;
          return { classId: c._id, className: c.name, attended, total, percent };
        }));
        const avg = perClassData.length ? Math.round((perClassData.reduce((s, it) => s + it.percent, 0) / perClassData.length) * 100) / 100 : 0;
        resolve({
          status: STATUS_RESPONSE.OK,
          data: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            classes: perClassData,
            summary: { totalClasses: perClassData.length, averagePercent: avg }
          }
        });
      } catch (e) { reject(e); }
    });
  },

  adminGetTeacherDetail: (teacherId) => {
    return new Promise(async (resolve, reject) => {
      try {
        const user = await User.findById(teacherId).select("_id name email role");
        if (!user || user.role !== ROLES.TEACHER) {
          return resolve({ status: STATUS_RESPONSE.NOT_FOUND, message: "Giáo viên không tồn tại" });
        }
        const classIds = await ClassJoinedModel.distinct('classId', { userId: helper.getMongoId(teacherId), role: ROLES.TEACHER  });
        if (classIds.length === 0) {
          return resolve({
            status: STATUS_RESPONSE.OK,
            data: { id: user._id, name: user.name, email: user.email, role: user.role, classes: [], summary: { totalClasses: 0, totalStudents: 0 } }
          });
        }
        const classes = await ClassSchemaModel.find({ _id: { $in: classIds } , isDelete: false}).select("_id name");
        const perClass = await Promise.all(classes.map(async (c) => {
          const [studentCount, sessions] = await Promise.all([
            ClassJoinedModel.countDocuments({ classId: c._id, role: ROLES.STUDENT }),
            qrHistoryModel.countDocuments({ classId: c._id, type: 'attendance' })
          ]);
          return { classId: c._id, className: c.name, studentCount, sessions };
        }));
        const totalStudents = perClass.reduce((s, it) => s + it.studentCount, 0);
        resolve({
          status: STATUS_RESPONSE.OK,
          data: { id: user._id, name: user.name, email: user.email, role: user.role, classes: perClass, summary: { totalClasses: perClass.length, totalStudents } }
        });
      } catch (e) { reject(e); }
    });
  }
};
