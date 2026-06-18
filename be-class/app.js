const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const cookieParser = require("cookie-parser");
const routes = require("./src/Routers");
const { errorHandlingMiddleware } = require("./src/middleware/catchingErrors/catchingErrorMiddleware");
const { connectRedis } = require("./src/utils/redis");
const { setupMail } = require("./src/services/EmailService");
const fs = require('fs');
const path = require('path');
const { seedData, seedExport, seedAdmin } = require("./src/utils/seed.data");
const { attendanceStudentJob } = require("./src/jobs/attendance-student-queue");
const app = express();


app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(bodyParser.json());

routes(app);

app.get("*", (req, res) => {
    res.send("Nhập Sai Đường Dẫn! Vui Lòng Nhập Lại >.<");
});


app.use(errorHandlingMiddleware);


connectRedis();
setupMail();;

attendanceStudentJob()
  .then(() => {
    console.log('⏰ chạy attendanceStudentJob job scheduled');
  })
  .catch((err) => {
    console.error('Error scheduling job:', err);
  });

app.use((req, res, next) => {
  const error = new Error("Not found");
  error.status = 404;
  next(error);
});

app.use((error, req, res, next) => {
    const statusCode = error.status || 500;
    res.status(statusCode).json({
        status: "error",
        code: statusCode,
        message: error.message || "Server Error",
        stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
});

seedAdmin().catch((err) => {
  console.error('Error seeding admin:', err);
});

// (async() => {
//     await seedAdmin();
//     await seedData();
//     await seedExport();
//     // // await testData("680cb90ae744ad6bd6898605")
// })()

module.exports = app;
