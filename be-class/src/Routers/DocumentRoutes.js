const express = require('express');
const documentController = require('../Controllers/DocumentController');
const { authMiddleware, authAminMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * Document Routes
 * 
 * All routes require authentication (authMiddleware)
 * Some routes require teacher/admin role (authAminMiddleware)
 */

// Apply authentication middleware to all routes
router.use(authMiddleware);

router.post('/upload', documentController.uploadDocumentHandler);
router.get('/class/:classId', documentController.getDocumentsByClassHandler);

/**
 * GET /api/documents/class/:classId/statistics
 * Get document statistics by class
 * Access: Teachers and Admins only
 */
router.get('/class/:classId/statistics', authAminMiddleware, documentController.getDocumentStatisticsHandler);

/**
 * GET /api/documents/user/:userId
 * Get all documents uploaded by a specific user
 * Access: All authenticated users
 * Query params: page, limit, search
 */
router.get('/user/:userId', documentController.getDocumentsByUserHandler);

/**
 * GET /api/documents/:documentId
 * Get document by ID
 * Access: All authenticated users
 * - Students: only if document is public
 * - Teachers/Admins: all documents
 */
router.get('/:documentId', documentController.getDocumentByIdHandler);

/**
 * PUT /api/documents/:documentId
 * Update document (name, description, status)
 * Access: Teachers and Admins only
 * Body: { name?, description?, status? }
 */
router.put('/:documentId', authAminMiddleware, documentController.updateDocumentHandler);

/**
 * DELETE /api/documents/:documentId
 * Delete document (also deletes from Cloudinary)
 * Access: Teachers and Admins only
 */
router.delete('/:documentId', authAminMiddleware, documentController.deleteDocumentHandler);

module.exports = router;

