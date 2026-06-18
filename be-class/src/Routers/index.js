const UserRouter = require("./UserRoutes");
const ClassRouter = require("./ClassRoutes");
const QrRouter = require("./QrRoutes");
const UploadRouter = require("./UploadRoutes");
const ExcelGradeRouter = require("./ExcelGradeRoutes");
const DocumentRouter = require("./DocumentRoutes");
// const HealthRouter = require("./HealthRoutes");

const routes = app => {
  app.use("/api/user", UserRouter);
  app.use("/api/class", ClassRouter); // Uncommented to use the SensorRouter
  app.use("/api/qr", QrRouter); // Uncommented to use the QrRouter
  app.use('/api/upload', UploadRouter);
  app.use('/api/excel-grade', ExcelGradeRouter); // Excel grade upload routes
  app.use('/api/documents', DocumentRouter); // Document management routes
};

module.exports = routes;
