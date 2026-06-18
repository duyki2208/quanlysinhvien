const express = require("express");
const router = express.Router();

const userController = require("../Controllers/UserController");

const {
  authMiddleware,
  authAminMiddleware,
} = require("../middleware/authMiddleware");
const {
  validationLogin,
  validationSignup,
} = require("../validations/validationValue");


router.post("/sign-up", validationSignup, userController.createUser);
router.post("/sign-in", validationLogin, userController.loginUser);
router.post("/forgot-password/request", userController.requestForgotPasswordOTP);
router.post("/forgot-password/confirm", userController.confirmForgotPasswordOTP);
router.post("/forgot-password", userController.forgotPassword);

router.post("/refresh",userController.refreshToken);
router.use(authMiddleware);
router.post("/logout", userController.logoutUser);
router.patch("/update-user/:id", userController.updateUser);
router.put("/", userController.updateUserPut);
router.get("/get-detail/:id",userController.getDetailsUser);

router.use(authAminMiddleware);
router.delete("/delete/:id", userController.deleteUser);
router.get("/get-all", userController.getAllUser);
router.post("/delete-many", userController.deleteMany);

router.post("/create-by-admin", userController.createUser);
router.get("/students", userController.adminListStudents);
router.get("/teachers", userController.adminListTeachers);
router.get("/students/:id", userController.adminGetStudentDetail);
router.get("/teachers/:id", userController.adminGetTeacherDetail);


module.exports = router;
