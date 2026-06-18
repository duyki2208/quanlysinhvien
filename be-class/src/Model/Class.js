const { Schema } = require("mongoose");
const mongoose = require("mongoose");

//LỚP Tham gia
const classedJoinSchema = new mongoose.Schema(
  {
    //user
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: true
    },
    role : {
      type: String,
      enum: ["teacher", "student"],
      default: "student"
    },
    attendanceRate: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true,
  }
);
classedJoinSchema.index({ userId: 1, classId: 1 , role : 1});
const ClassJoinedModel = mongoose.model("ClassJoined", classedJoinSchema);

const classSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    status: {
      type: String,
      enum: ["open", "close"],
      default: "open"
    },
    countStudent: {
      type: Number,
      default: 0
    },
    uniqueCode: {
      type: String,
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    isDelete: {
      type: Boolean,
      default: false
    },
    academicCredit: {
      type: Number,
      required: true
    }
  },
  {
    timestamps: true,
  }
);

classSchema.index({ createdBy: 1, uniqueCode:1, isDelete: 1});
const ClassSchemaModel = mongoose.model("Class", classSchema);


const attendanceClassSchema = new mongoose.Schema(
  {
    classId: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: true
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    type :{
      type: String,
      enum: ['active', 'inactive'], 
    },
    qrId:{
      type: Schema.Types.ObjectId,
      ref: 'QR',
    },
    sessionId:{
      type: String,
      required: true
    },
    timeAttendance: {
      type: Date,
      required: true
    },
  },
  {
    timestamps: true,
  }
);

attendanceClassSchema.index({ classId: 1, sessionId:1, userId: 1, type: 1});
const AttendanceClassModel = mongoose.model("AttendanceClass", attendanceClassSchema);


module.exports = {
  ClassJoinedModel,
  ClassSchemaModel,
  AttendanceClassModel
};