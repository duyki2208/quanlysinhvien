const jwt = require("jsonwebtoken");
const { verifyToken } = require("../services/JwtService");
const { STATUS_RESPONSE, ROLES } = require("../utils/constants");


const authMiddleware = async (req, res, next) => {
  if (!req.headers?.authorization) {
    return res.status(401).json({
      status: STATUS_RESPONSE.UNAUTHORIZED,
      message: "Không có token",
    });
  }

  const accessToken = req.headers.authorization.split(" ")[1];
  
  const data = verifyToken(accessToken, process.env.PRIVATE_KEY);
  
  if (!data?.payload) {
    return res.status(401).json({
      type: "login",
      status: STATUS_RESPONSE.UNAUTHORIZED,
      message: "Bạn không có quyền truy cập",
    });
  }

  req.user = data.payload;
  next();
};

const authAminMiddleware = async (req, res, next) => {
  if(!req.user || req.user.role !== ROLES.TEACHER && req.user.role !== ROLES.ADMIN) {
    return res.status(403).json({
      status: STATUS_RESPONSE.FORBIDDEN,
      message: "Ban khong co quyen truy cap",
    });
  }    

  next();
};

module.exports = { authMiddleware, authAminMiddleware };
