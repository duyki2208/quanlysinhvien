const { ClassSchemaModel, ClassJoinedModel, AttendanceClassModel } = require("../Model/Class");
const { QrModel, qrHistoryModel } = require("../Model/QR");

module.exports = async function (job) {
    console.log('Processing attendance student job:', job.id);

    // kiểm tra thời gian hết hạn qr và khóa qr
    // đồng thời cập nhật trạng thái điểm danh

    // lay những thằng qr hết hạn nhưng trạng thái vẫn active để cập nhật
    const qrHis = await QrModel.find({ expiresAt: { $lt: new Date() }, status: 'active' } );
    console.log("danh sách qr: ", qrHis.map(qr => qr._id));
    
    for (const qr of qrHis) {
        if(qr.type === 'attendance') {
        //  lấy danh sách user đã quét qr này
          const userIds = await qrHistoryModel.distinct('userId', { classId: qr.classId, sessionId: qr.sessionId, type: 'attendance' });
          if (userIds.length > 0) {
            const docs = userIds.map(userId => ({
                userId,
                classId: qr.classId,
                sessionId: qr.sessionId,
                type: 'active',
                qrId: qr._id,
                timeAttendance: qr.createdAt
              }));
              await AttendanceClassModel.insertMany(docs);
          }
        }
        qr.status = 'inactive';
        await qr.save();
    }
  };