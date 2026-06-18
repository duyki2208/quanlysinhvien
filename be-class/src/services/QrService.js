const { QrModel, qrHistoryModel } = require('../Model/QR'); 
const QRCode = require('qrcode'); 
const {helper} = require('../utils/fun');
const { runInTransaction } = require('../../db');
const { ClassSchemaModel, ClassJoinedModel } = require('../Model/Class');

async function createQr(qrData, userId) {
  try {
    const newQrData = { ...qrData, createdByUserId: userId };

    const newQr = new QrModel(newQrData);
    const qrImage = await QRCode.toDataURL(`http://localhost:4002/qr?qrId=${String(newQr._id)}&classId=${qrData.classId}&type=${qrData.type}&sessionId=${qrData.sessionId}`);
    newQr.qrImage = qrImage;
    await newQr.save();
    return newQr;
  } catch (error) {
    throw new Error(`Lỗi khi tạo QR: ${error.message}`);
  }
}

async function getAllQrs(filter={}, user) {
  try {
    const userId = helper.getMongoId(user._id || user.id);
    const record = await QrModel.find(filter);
    return record
  } catch (error) {
    throw new Error(`Lỗi khi lấy tất cả QR: ${error.message}`);
  }
}

async function getQrById(qrId) {
  try {
    const qr = await QrModel.findById(qrId);
    if (!qr) {
      throw new Error('QR không tồn tại');
    }

    if (qr.expiresAt < new Date() || qr.status !== 'active') {
      throw new Error('QR đã hết hạn hoặc không hoạt động');
    }
    return qr;
  } catch (error) {
    throw new Error(`Lỗi khi lấy QR theo ID: ${error.message}`);
  }
}

async function updateQr(qrId, updateData) {
  try {
    const updatedQr = await QrModel.findByIdAndUpdate(qrId, updateData, { new: true, runValidators: true });
    if (!updatedQr) {
      throw new Error('QR không tồn tại');
    }
    if (updateData.content || updateData.type || updateData.sessionId) {
      updatedQr.qrImage = await QRCode.toDataURL(`${updateData.content || updatedQr.content}-${updateData.type || updatedQr.type}-${updateData.sessionId || updatedQr.sessionId}`);
      await updatedQr.save();
    }
    return updatedQr;
  } catch (error) {
    throw new Error(`Lỗi khi cập nhật QR: ${error.message}`);
  }
}

async function deleteQr(qrId) {
  try {
    const deletedQr = await QrModel.findByIdAndDelete(qrId);
    if (!deletedQr) {
      throw new Error('QR không tồn tại');
    }
    await qrHistoryModel.deleteMany({ qrId });
    return deletedQr;
  } catch (error) {
    throw new Error(`Lỗi khi xóa QR: ${error.message}`);
  }
}

async function createQrHistory(historyData, userId) {
  try {
    const qr = await QrModel.findOne({ _id: helper.getMongoId(historyData.qrId) , sessionId: historyData.sessionId, type: historyData.type, status: 'active', expiresAt: { $gt: new Date() } });
    if (!qr) {
      throw new Error('QR đã hết hạn hoặc không hoạt động');
    }
    const isQrHistory = await qrHistoryModel.findOne({ qrId: qr._id, userId: historyData.userId, type: historyData.type });
    if(isQrHistory) {
      throw new Error('Bạn đã quét QR rồi');
    }

    if(historyData.type === 'join_class') {
      //  tìm class
      const classDoc = await ClassSchemaModel.findById(historyData.classId);
      if (!classDoc) {
        throw new Error('Lớp không tồn tại');
      }
      if (classDoc.status === 'close' || classDoc.status === 'inactive') {
        throw new Error('Lớp đã đóng và không thể tham gia');
      }
      //  kiểm tra đã tham gia chưa
      const existingJoin = await ClassJoinedModel.findOne({ userId: historyData.userId, classId: historyData.classId });
      if (existingJoin) {
        throw new Error('Bạn đã tham gia lớp này');
      }

      //  tham gia lớp
      return await runInTransaction(async (session) => {
        const join = new ClassJoinedModel({ userId: historyData.userId, classId: historyData.classId, role: 'student' });
        classDoc.countStudent += 1;
        await classDoc.save({ session });
        await join.save({ session });
        return classDoc;
      });
    }

    //  kiểm tra đã tham gia chưa
    const existingJoin = await ClassJoinedModel.findOne({ userId: historyData.userId, classId: historyData.classId, role: 'student' });
    if (!existingJoin) {
      throw new Error('Bạn chưa tham gia lớp này');
    }

    const newHistory = new qrHistoryModel(historyData);
    await newHistory.save();
    return newHistory;
  } catch (error) {
    console.log("`Lỗi khi tạo lịch sử QR: ", error);
    throw new Error(error.message);
  }
}

async function getQrHistoryByUser(userId) {
  try {
    return await qrHistoryModel.find({ userId }).populate('qrId classId');
  } catch (error) {
    throw new Error(`Lỗi khi lấy lịch sử QR theo user: ${error.message}`);
  }
}

// Function to get QR history by class ID
async function getQrHistoryByClass(classId) {
  try {
    return await qrHistoryModel.find({ classId }).populate('qrId userId');
  } catch (error) {
    throw new Error(`Lỗi khi lấy lịch sử QR theo lớp: ${error.message}`);
  }
}

module.exports = {
  createQr,
  getAllQrs,
  getQrById,
  updateQr,
  deleteQr,
  createQrHistory,
  getQrHistoryByUser,
  getQrHistoryByClass
};