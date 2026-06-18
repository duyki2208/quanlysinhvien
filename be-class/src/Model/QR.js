const mongoose = require('mongoose');
const { TYPE_QR } = require('../utils/constants');

const qrSchema = new mongoose.Schema({
  content: {
    type: String,// thông tin qr
    trim: true,
    default: ''
  },
  qrImage: {
    type: String,  // Base64/url của hình ảnh QR 
    required: true
  },
  status: {
    enum: ['active', 'inactive' , 'locked'],
    type: String, // active : hoạt động, inactive: không hoạt động, locked: khóa (có thể mở lại để sử dụng)
    default: 'active' // trạng thái
  },
  expiresAt: {
    type: Date,
    required: true // thời gian hết hạn
  },
  sessionId: {
    type : String,
    required: true
  },
  type :{
    type: String,
    enum: ['attendance', 'join_class'], // attendance: điểm danh, other: khác
    default: TYPE_QR.ATTENDANCE
  },
  createdByUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  classId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Class",
},
}, {
  timestamps: true  
});

qrSchema.index({ sessionId: 1 }); 
const QrModel = mongoose.model("QR", qrSchema);

// Lịch sử quét QR
const qrHistorySchema = new mongoose.Schema(
  {
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    },
    classId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Class",
    },
    qrId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QR",
      required: true,
    },
    type: {
      type: String,
      enum: ['attendance', 'join_class'], // attendance: điểm danh, join_class: tham gia lớp học
      required: true,
    },
    sessionId: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const qrHistoryModel = mongoose.model("QrHistory", qrHistorySchema);
module.exports = {
  QrModel,
  qrHistoryModel
};
