const UserService = require("../services/UserService");
const JwtService = require("../services/JwtService");
const { STATUS_RESPONSE } = require("../utils/constants");

const createUser = async (req, res) => {
  try {
    const response = await UserService.createUser(req.body);
    return res.status(200).json(response);
  } catch (e) {
    return res.status(404).json({
      status: STATUS_RESPONSE.NOT_FOUND,
      data: e,
    });
  }
};

const loginUser = async (req, res, next) => {
  try {
    const data = await UserService.loginUser(req.body);

    // set cookie
    res.cookie("refresh_token", data.tokens.refreshToken.refresh, {
      secure: false,
      sameSite: "strict",
      path: "/",
    });

    if (!data) return res.status(404).json({ message: "Bad Request" });
    return res.status(200).json({
      status: STATUS_RESPONSE.OK,
      data,
    });
  } catch (err) {
    return next(err);
  }
};

const updateUser = async (req, res) => {
  try {
    const userId = req.params.id;

    const data = req.body;
    if (!userId) {
      return res.status(403).json({
        status: STATUS_RESPONSE.NOT_FOUND,
        message: "Lỗi thông tin ID người dùng",
      });
    }
    const response = await UserService.updateUser(userId, data);
    return res.status(200).json({
      status: STATUS_RESPONSE.OK,
      data: response,
    });
  } catch (e) {
    return res.status(404).json({
      message: e,
    });
  }
};

const updateUserPut = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const data = req.body;

    if (!userId) {
      return res.status(400).json({
        status: STATUS_RESPONSE.BAD_REQUEST,
        message: "Thiếu thông tin ID người dùng",
      });
    }

    // Validate required fields for PUT method
    if (!data.name && !data.role) {
      return res.status(400).json({
        status: STATUS_RESPONSE.BAD_REQUEST,
        message: "Cần ít nhất một trường để cập nhật (name hoặc role)",
      });
    }

    const response = await UserService.updateUser(userId, data);
    return res.status(200).json({
      status: STATUS_RESPONSE.OK,
      data: response,
    });
  } catch (e) {
    return res.status(400).json({
      status: STATUS_RESPONSE.BAD_REQUEST,
      message: e.message || e,
    });
  }
};

const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    if (!userId || typeof userId !== "string") {
      return res.status(403).json({
        status: STATUS_RESPONSE.NOT_FOUND,
        message: "Kiểm tra lại thông tin",
      });
    }
    const response = await UserService.deleteUser(userId);
    return res.status(200).json(response);
  } catch (e) {
    return res.status(404).json({
      status: STATUS_RESPONSE.NOT_FOUND,
      message: e,
    });
  }
};

const deleteMany = async (req, res) => {
  try {
    const ids = req.body.ids;
    if (!ids) {
      return res.status(403).json({
        status: STATUS_RESPONSE.NOT_FOUND,
        message: "Lỗi thông tin người dùng",
      });
    }
    const response = await UserService.deleteManyUser(ids);
    return res.status(200).json(response);
  } catch (e) {
    return res.status(404).json({
      message: e,
    });
  }
};

const getAllUser = async (req, res) => {
  try {
    const page = req.body.page || 1;
    const limit = req.body.limit || 6;
    const response = await UserService.getAllUser(page, limit);
    return res.status(200).json(response);
  } catch (e) {
    return res.status(404).json({
      message: e,
    });
  }
};

const getDetailsUser = async (req, res) => {
  try {
    const userId = req.params.id;
    if (!userId) {
      return res.status(403).json({
        status: STATUS_RESPONSE.NOT_FOUND,
        message: "Lỗi thông tin người dùng",
      });
    }
    const response = await UserService.getDetailsUser(userId);
    return res.status(200).json({
      status: STATUS_RESPONSE.OK,
      data: response,
    });
  } catch (e) {
    return res.status(404).json({
      message: e,
    });
  }
};

const refreshToken = async (req, res) => {
  try {
    // refreshToken
    let refresh_token = req.headers.cookie.split("=")[1];
    if (!refresh_token) {
      return res.status(403).json({
        status: STATUS_RESPONSE.NOT_FOUND,
        message: "The token is required",
      });
    }
    const response = await JwtService.refreshTokenJwtService(refresh_token);
    return res.status(200).json({
      status: STATUS_RESPONSE.OK,
      data: response,
      tokens: response.tokens,
    });
  } catch (e) {
    return res.status(404).json({
      message: e,
    });
  }
};

const logoutUser = async (req, res) => {
  try {

    res.clearCookie("refresh_token");
    return res.status(200).json({
      status: STATUS_RESPONSE.OK,
      message: "Đăng xuất thành công",
    });
  } catch (e) {
    return res.status(404).json({
      message: e,
    });
  }
};

// lấy OTP
const requestForgotPasswordOTP = async (req, res) => {
 try {
  const { email = "" } = req.body;
  if (!email) return res.status(400).json({ message: "Thiếu thông tin email" });
  const response = await UserService.requestForgotPasswordOTP(email);
  return res.status(200).json({
    status: STATUS_RESPONSE.OK,
    data: response,
  });
 } catch (error) {
  return res.status(404).json({
    message: error,
  });
 }
};
const confirmForgotPasswordOTP = async (req, res) => {
 try {
  const { email = "", code = "" } = req.body;
  if (!email || !code) return res.status(400).json({ message: "Thiếu thông tin" });
     const response = await UserService.confirmForgotPasswordOTP(email, code);
    return res.status(200).json({
      status: STATUS_RESPONSE.OK,
      data: response,
    });
 } catch (error) {
  return res.status(404).json({
    message: error,
  });
 }
};
const forgotPassword = async (req, res) => {
 try {
  const { email = "", password = "" } = req.body;
  if (!email || !password) return res.status(400).json({ message: "Thiếu thông tin" });
  const response = await UserService.forgotPassword(email, password);
  return res.status(200).json({
    status: STATUS_RESPONSE.OK,
    data: response,
  });
 } catch (error) {
  return res.status(404).json({
    message: error,
  });
 }
};


const sendMailMinhThanh = async (req, res) => {
  try {
   const { from = "", to="", content="" } = req.body;
   if (!from || !to || !content) return res.status(400).json({ message: "Thiếu thông tin" });
   const response = await UserService.sendMailThanh(from, to, content);
   if(response){
      return res.status(200).json({
        status: STATUS_RESPONSE.OK,
        message: "Gửi mail thành công",
      });
   }
   return res.status(400).json({
     status: STATUS_RESPONSE.NOT_FOUND,
     message: "Gửi mail không thành công",
   });
  } catch (error) {
   return res.status(404).json({
     message: error,
   });
  }
 };

// ===================== ADMIN MOCK ENDPOINTS =====================
const adminListStudents = async (req, res) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const search = (req.query.search || '').trim();
    const response = await UserService.adminListStudents(page, limit, search);
    return res.status(200).json({ status: STATUS_RESPONSE.OK, data: response.data, pagination: response.pagination });
  } catch (e) {
    return res.status(500).json({ message: e.message || e });
  }
};

const adminListTeachers = async (req, res) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const search = (req.query.search || '').trim();
    const response = await UserService.adminListTeachers(page, limit, search);
    return res.status(200).json({ status: STATUS_RESPONSE.OK, data: response.data, pagination: response.pagination });
  } catch (e) {
    return res.status(500).json({ message: e.message || e });
  }
};

const adminGetStudentDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const response = await UserService.adminGetStudentDetail(id);
    if (response.status !== STATUS_RESPONSE.OK) return res.status(404).json(response);
    return res.status(200).json(response);
  } catch (e) {
    return res.status(500).json({ message: e.message || e });
  }
};

const adminGetTeacherDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const response = await UserService.adminGetTeacherDetail(id);
    if (response.status !== STATUS_RESPONSE.OK) return res.status(404).json(response);
    return res.status(200).json(response);
  } catch (e) {
    return res.status(500).json({ message: e.message || e });
  }
};

module.exports = {
  createUser,
  loginUser,
  updateUser,
  updateUserPut,
  deleteUser,
  getAllUser,
  getDetailsUser,
  refreshToken,
  logoutUser,
  deleteMany,
  requestForgotPasswordOTP,
  confirmForgotPasswordOTP,
  forgotPassword,
  sendMailMinhThanh,
  adminListStudents,
  adminListTeachers,
  adminGetStudentDetail,
  adminGetTeacherDetail

};
