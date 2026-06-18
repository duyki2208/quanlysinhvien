const DocumentModel = require('../Model/Document');
const { ClassSchemaModel, ClassJoinedModel } = require('../Model/Class');
const { ApiError } = require('../middleware/catchingErrors/apiError');
const { ROLES } = require('../utils/constants');
const { deleteFromCloudinary } = require('./CloudinaryService');

/**
 * Upload document to class
 * @param {Object} documentData - Document information
 * @param {String} documentData.name - File name
 * @param {Number} documentData.size - File size in bytes
 * @param {String} documentData.type - File type
 * @param {String} documentData.url - Cloudinary URL
 * @param {String} documentData.cloudinaryPublicId - Cloudinary public ID
 * @param {String} documentData.classId - Class ID
 * @param {String} documentData.status - public or private
 * @param {String} documentData.description - Optional description
 * @param {Object} user - User object (uploadBy)
 * @returns {Promise<Object>} Created document
 */
const uploadDocument = async (documentData, user) => {
  try {
    const { classId, name, size, type, url, cloudinaryPublicId, status, description } = documentData;

    // Validate class exists
    const classExists = await ClassSchemaModel.findById(classId);
    if (!classExists) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Check if user is teacher or admin
    if (user.role !== ROLES.TEACHER && user.role !== ROLES.ADMIN) {
      // Check if student is in class
      const isInClass = await ClassJoinedModel.findOne({
        userId: user._id || user.id,
        classId: classId,
        role: ROLES.STUDENT
      });

      if (!isInClass) {
        throw new ApiError(403, 'Bạn không có quyền tải tài liệu lên lớp này');
      }
    }

    // Create new document
    const newDocument = await DocumentModel.create({
      name,
      size,
      type,
      url,
      cloudinaryPublicId,
      classId,
      uploadBy: user._id || user.id,
      status: status || 'public',
      description: description || ''
    });

    return await newDocument.populate('uploadBy', 'name email avatar');
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, 'Lỗi khi tải tài liệu: ' + error.message);
  }
};

/**
 * Get documents by class
 * Students: only get public documents
 * Teachers/Admins: get all documents
 * @param {String} classId - Class ID
 * @param {Object} user - User object
 * @param {Object} filters - Query filters (page, limit, search, status)
 * @returns {Promise<Object>} Documents list with pagination
 */
const getDocumentsByClass = async (classId, user, filters = {}) => {
  try {
    const { page = 1, limit = 10, search = '', status } = filters;

    // Validate class exists
    const classExists = await ClassSchemaModel.findById(classId);
    if (!classExists) {
      throw new ApiError(404, 'Không tìm thấy lớp học');
    }

    // Build query
    const query = {
      classId: classId,
      isDeleted: false
    };

    // If student, only show public documents
    if (user.role === ROLES.STUDENT) {
      query.status = 'public';
    } else if (status) {
      // Teachers/Admins can filter by status
      query.status = status;
    }

    // Search by name or description
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await DocumentModel.countDocuments(query);

    const documents = await DocumentModel.find(query)
      .populate('uploadBy', 'name email avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    return {
      documents,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, 'Lỗi khi lấy danh sách tài liệu: ' + error.message);
  }
};

/**
 * Get document by ID
 * @param {String} documentId - Document ID
 * @param {Object} user - User object
 * @returns {Promise<Object>} Document
 */
const getDocumentById = async (documentId, user) => {
  try {
    const document = await DocumentModel.findOne({
      _id: documentId,
      isDeleted: false
    }).populate('uploadBy', 'name email avatar');

    if (!document) {
      throw new ApiError(404, 'Không tìm thấy tài liệu');
    }

    // If student, check if document is public
    if (user.role === ROLES.STUDENT && document.status === 'private') {
      throw new ApiError(403, 'Bạn không có quyền xem tài liệu này');
    }

    return document;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, 'Lỗi khi lấy thông tin tài liệu: ' + error.message);
  }
};

/**
 * Update document
 * Only teachers and admins can update
 * @param {String} documentId - Document ID
 * @param {Object} updateData - Update data (name, description, status)
 * @param {Object} user - User object
 * @returns {Promise<Object>} Updated document
 */
const updateDocument = async (documentId, updateData, user) => {
  try {
    // Only teachers and admins can update
    if (user.role !== ROLES.TEACHER && user.role !== ROLES.ADMIN) {
      throw new ApiError(403, 'Bạn không có quyền cập nhật tài liệu');
    }

    const document = await DocumentModel.findOne({
      _id: documentId,
      isDeleted: false
    });

    if (!document) {
      throw new ApiError(404, 'Không tìm thấy tài liệu');
    }

    // If teacher, check if they belong to the class
    if (user.role === ROLES.TEACHER) {
      const isTeacherInClass = await ClassJoinedModel.findOne({
        userId: user._id || user.id,
        classId: document.classId,
        role: ROLES.TEACHER
      });

      if (!isTeacherInClass) {
        throw new ApiError(403, 'Bạn không có quyền cập nhật tài liệu của lớp này');
      }
    }

    // Update allowed fields
    const allowedFields = ['name', 'description', 'status'];
    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        document[field] = updateData[field];
      }
    });

    await document.save();

    return await document.populate('uploadBy', 'name email avatar');
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, 'Lỗi khi cập nhật tài liệu: ' + error.message);
  }
};

/**
 * Delete document
 * Only teachers and admins can delete
 * Also deletes from Cloudinary
 * @param {String} documentId - Document ID
 * @param {Object} user - User object
 * @returns {Promise<Object>} Success message
 */
const deleteDocument = async (documentId, user) => {
  try {
    // Only teachers and admins can delete
    if (user.role !== ROLES.TEACHER && user.role !== ROLES.ADMIN) {
      throw new ApiError(403, 'Bạn không có quyền xóa tài liệu');
    }

    const document = await DocumentModel.findOne({
      _id: documentId,
      isDeleted: false
    });

    if (!document) {
      throw new ApiError(404, 'Không tìm thấy tài liệu');
    }

    // If teacher, check if they belong to the class
    if (user.role === ROLES.TEACHER) {
      const isTeacherInClass = await ClassJoinedModel.findOne({
        userId: user._id || user.id,
        classId: document.classId,
        role: ROLES.TEACHER
      });

      if (!isTeacherInClass) {
        throw new ApiError(403, 'Bạn không có quyền xóa tài liệu của lớp này');
      }
    }

    // Delete from Cloudinary first
    try {
      await deleteFromCloudinary(document.cloudinaryPublicId);
    } catch (cloudinaryError) {
      console.error('Error deleting from Cloudinary:', cloudinaryError);
      // Continue with database deletion even if Cloudinary deletion fails
    }

    // Soft delete in database
    document.isDeleted = true;
    await document.save();

    return {
      message: 'Xóa tài liệu thành công',
      documentId: document._id
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(500, 'Lỗi khi xóa tài liệu: ' + error.message);
  }
};

/**
 * Get documents uploaded by user
 * @param {String} userId - User ID
 * @param {Object} filters - Query filters
 * @returns {Promise<Object>} Documents list with pagination
 */
const getDocumentsByUser = async (userId, filters = {}) => {
  try {
    const { page = 1, limit = 10, search = '' } = filters;

    const query = {
      uploadBy: userId,
      isDeleted: false
    };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await DocumentModel.countDocuments(query);

    const documents = await DocumentModel.find(query)
      .populate('classId', 'name uniqueCode')
      .populate('uploadBy', 'name email avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    return {
      documents,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    };
  } catch (error) {
    throw new ApiError(500, 'Lỗi khi lấy danh sách tài liệu: ' + error.message);
  }
};

/**
 * Get document statistics by class
 * Only for teachers and admins
 * @param {String} classId - Class ID
 * @returns {Promise<Object>} Statistics
 */
const getDocumentStatistics = async (classId) => {
  try {
    const total = await DocumentModel.countDocuments({
      classId,
      isDeleted: false
    });

    const publicCount = await DocumentModel.countDocuments({
      classId,
      status: 'public',
      isDeleted: false
    });

    const privateCount = await DocumentModel.countDocuments({
      classId,
      status: 'private',
      isDeleted: false
    });

    // Get total size
    const documents = await DocumentModel.find({
      classId,
      isDeleted: false
    }).select('size');

    const totalSize = documents.reduce((sum, doc) => sum + doc.size, 0);

    // Get documents by type
    const documentsByType = await DocumentModel.aggregate([
      {
        $match: {
          classId: require('mongoose').Types.ObjectId(classId),
          isDeleted: false
        }
      },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          totalSize: { $sum: '$size' }
        }
      }
    ]);

    return {
      total,
      publicCount,
      privateCount,
      totalSize,
      documentsByType
    };
  } catch (error) {
    throw new ApiError(500, 'Lỗi khi lấy thống kê tài liệu: ' + error.message);
  }
};

module.exports = {
  uploadDocument,
  getDocumentsByClass,
  getDocumentById,
  updateDocument,
  deleteDocument,
  getDocumentsByUser,
  getDocumentStatistics
};

