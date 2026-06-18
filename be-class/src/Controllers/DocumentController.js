const documentService = require('../services/DocumentService');
const { ApiError } = require('../middleware/catchingErrors/apiError');

/**
 * Upload document handler
 * POST /api/documents/upload
 */
const uploadDocumentHandler = async (req, res) => {
  try {
    const { name, size, type, url, cloudinaryPublicId, classId, status, description } = req.body;

    // Validate required fields
    if (!name || !size || !type || !url || !cloudinaryPublicId || !classId) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin bắt buộc: name, size, type, url, cloudinaryPublicId, classId'
      });
    }

    const documentData = {
      name,
      size,
      type,
      url,
      cloudinaryPublicId,
      classId,
      status: status || 'public',
      description: description || ''
    };

    const document = await documentService.uploadDocument(documentData, req.user);

    res.status(201).json({
      success: true,
      message: 'Tải tài liệu lên thành công',
      data: document
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Upload document error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi tải tài liệu lên'
    });
  }
};

/**
 * Get documents by class handler
 * GET /api/documents/class/:classId
 */
const getDocumentsByClassHandler = async (req, res) => {
  try {
    const { classId } = req.params;
    const filters = req.query;

    if (!classId) {
      return res.status(400).json({
        success: false,
        message: 'Class ID là bắt buộc'
      });
    }

    const result = await documentService.getDocumentsByClass(classId, req.user, filters);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Get documents by class error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách tài liệu'
    });
  }
};

/**
 * Get document by ID handler
 * GET /api/documents/:documentId
 */
const getDocumentByIdHandler = async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!documentId) {
      return res.status(400).json({
        success: false,
        message: 'Document ID là bắt buộc'
      });
    }

    const document = await documentService.getDocumentById(documentId, req.user);

    res.status(200).json({
      success: true,
      data: document
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Get document by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy thông tin tài liệu'
    });
  }
};

/**
 * Update document handler
 * PUT /api/documents/:documentId
 */
const updateDocumentHandler = async (req, res) => {
  try {
    const { documentId } = req.params;
    const updateData = req.body;

    if (!documentId) {
      return res.status(400).json({
        success: false,
        message: 'Document ID là bắt buộc'
      });
    }

    const document = await documentService.updateDocument(documentId, updateData, req.user);

    res.status(200).json({
      success: true,
      message: 'Cập nhật tài liệu thành công',
      data: document
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Update document error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi cập nhật tài liệu'
    });
  }
};

/**
 * Delete document handler
 * DELETE /api/documents/:documentId
 */
const deleteDocumentHandler = async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!documentId) {
      return res.status(400).json({
        success: false,
        message: 'Document ID là bắt buộc'
      });
    }

    const result = await documentService.deleteDocument(documentId, req.user);

    res.status(200).json({
      success: true,
      message: result.message,
      data: { documentId: result.documentId }
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Delete document error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi xóa tài liệu'
    });
  }
};

/**
 * Get documents by user handler
 * GET /api/documents/user/:userId
 */
const getDocumentsByUserHandler = async (req, res) => {
  try {
    const { userId } = req.params;
    const filters = req.query;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID là bắt buộc'
      });
    }

    const result = await documentService.getDocumentsByUser(userId, filters);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Get documents by user error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy danh sách tài liệu của người dùng'
    });
  }
};

/**
 * Get document statistics by class handler
 * GET /api/documents/class/:classId/statistics
 */
const getDocumentStatisticsHandler = async (req, res) => {
  try {
    const { classId } = req.params;

    if (!classId) {
      return res.status(400).json({
        success: false,
        message: 'Class ID là bắt buộc'
      });
    }

    const statistics = await documentService.getDocumentStatistics(classId);

    res.status(200).json({
      success: true,
      data: statistics
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    console.error('Get document statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Lỗi server khi lấy thống kê tài liệu'
    });
  }
};

module.exports = {
  uploadDocumentHandler,
  getDocumentsByClassHandler,
  getDocumentByIdHandler,
  updateDocumentHandler,
  deleteDocumentHandler,
  getDocumentsByUserHandler,
  getDocumentStatisticsHandler
};

