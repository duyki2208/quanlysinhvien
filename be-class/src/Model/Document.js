const mongoose = require("mongoose");
const { Schema } = mongoose;

/**
 * Document Schema - Quản lý tài liệu của lớp học
 * 
 * Fields:
 * - name: Tên file tài liệu
 * - size: Kích thước file (bytes)
 * - type: Loại file (image, document, pdf, etc.)
 * - uploadBy: Người tải lên (ref User)
 * - url: URL file trên Cloudinary
 * - cloudinaryPublicId: Public ID để xóa file trên Cloudinary
 * - classId: Lớp học liên quan (ref Class)
 * - status: Trạng thái hiển thị (public/private)
 * - description: Mô tả file (optional)
 */
const documentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    size: {
      type: Number,
      required: true,
      min: 0
    },
    type: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },
    uploadBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    url: {
      type: String,
      required: true
    },
    cloudinaryPublicId: {
      type: String,
      required: true,
      index: true
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ["public", "private"],
      default: "public"
    },
    description: {
      type: String,
      trim: true,
      default: ""
    },
    isDeleted: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true,
  }
);

// Indexes for better query performance
documentSchema.index({ classId: 1, status: 1, isDeleted: 1 });
documentSchema.index({ uploadBy: 1, createdAt: -1 });
documentSchema.index({ classId: 1, isDeleted: 1, createdAt: -1 });

const DocumentModel = mongoose.model("Document", documentSchema);

module.exports = DocumentModel;

