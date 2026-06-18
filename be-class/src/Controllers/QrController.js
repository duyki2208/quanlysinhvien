const qrService = require('../services/QrService'); // Import the QR service
const Joi = require('joi'); // Import Joi for validation

const createQrSchema = Joi.object({
  content: Joi.string().optional().trim(),
  expiresAt: Joi.date().required(),
  status: Joi.string().valid('active', 'inactive', 'locked').default('active'),
  type: Joi.string().valid('attendance', 'join_class').required(),
  sessionId: Joi.string().required(),
  classId: Joi.string().required().trim()
});

const updateQrSchema = Joi.object({
  content: Joi.string().trim().optional(),
  expiresAt: Joi.date().optional(),
  status: Joi.string().valid('active', 'inactive', 'locked').optional(),
  type: Joi.string().valid('attendance', 'join_class').optional(),
  sessionId: Joi.string().optional()
});

const createHistorySchema = Joi.object({
  qrId: Joi.string().required(),
  classId: Joi.string().required(),
  type: Joi.string().required(),
  sessionId: Joi.string().required()
});

async function createQrHandler(req, res) {
  try {
    const { error, value } = createQrSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: `Lỗi xác thực: ${error.details[0].message}` });
    }
    const newQr = await qrService.createQr(value,req.user._id || req.user.id );
    res.status(201).json({ message: 'QR được tạo thành công', data: newQr });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

async function getAllQrsHandler(req, res) {
  try {
    const qrs = await qrService.getAllQrs(req.query, req.user);
    res.status(200).json({ data: qrs });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// Handler for getting a QR by ID
async function getQrByIdHandler(req, res) {
  try {
    const { id } = req.params;
    const qr = await qrService.getQrById(id);
    res.status(200).json({ data: qr });
  } catch (error) {
    res.status(404).json({ message: error.message });
  }
}

// Handler for updating a QR
async function updateQrHandler(req, res) {
  try {
    const { error, value } = updateQrSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: `Lỗi xác thực: ${error.details[0].message}` });
    }
    const { id } = req.params;
    const updatedQr = await qrService.updateQr(id, value);
    res.status(200).json({ message: 'QR được cập nhật thành công', data: updatedQr });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

// Handler for deleting a QR
async function deleteQrHandler(req, res) {
  try {
    const { id } = req.params;
    const deletedQr = await qrService.deleteQr(id);
    res.status(200).json({ message: 'QR được xóa thành công', data: deletedQr });
  } catch (error) {
    res.status(404).json({ message: error.message });
  }
}

// Handler for creating QR history
async function createQrHistoryHandler(req, res) {
  try {
    const { error, value } = createHistorySchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: `Lỗi xác thực: ${error.details[0].message}` });
    }
    const history = await qrService.createQrHistory({...value, userId: req.user._id || req.user.id });
    res.status(201).json({ message: `Quét QR ${value.type === 'attendance' ? 'điểm danh' : 'tham gia lớp'} thành công`, data: history });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

// Handler for getting QR history by user
async function getQrHistoryByUserHandler(req, res) {
  try {
    const { userId } = req.params;
    const history = await qrService.getQrHistoryByUser(userId);
    res.status(200).json({ data: history });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

// Handler for getting QR history by class
async function getQrHistoryByClassHandler(req, res) {
  try {
    const { classId } = req.params;
    const history = await qrService.getQrHistoryByClass(classId);
    res.status(200).json({ data: history });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

module.exports = {
  createQrHandler,
  getAllQrsHandler,
  getQrByIdHandler,
  updateQrHandler,
  deleteQrHandler,
  createQrHistoryHandler,
  getQrHistoryByUserHandler,
  getQrHistoryByClassHandler
};