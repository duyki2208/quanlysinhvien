const mongoose = require("mongoose");
const { Schema } = mongoose;

const gradeSchema = new Schema({
  classId: { type: Schema.Types.ObjectId, ref: "Class", required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  
  // 4 đầu điểm cố định
  attendance: { type: Number, min: 0, max: 10, default: 0 }, // chuyên cần
  homework: { type: Number, min: 0, max: 10, default: 0 },   // bài tập
  midterm: { type: Number, min: 0, max: 10, default: 0 },    // giữa kỳ
  final: { type: Number, min: 0, max: 10, default: 0 },      // cuối kỳ

  letterGrade: { type: String},
  gpaValue: { type: Number},     
  gradedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  updatedAt: { type: Date, default: Date.now },
  isDelete: { type: Boolean, default: false },
});

gradeSchema.index({ classId: 1, studentId: 1 });

const Grade = mongoose.model("Grade", gradeSchema);

module.exports = Grade;
