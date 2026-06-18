const cloudinary = require('../config/cloudinary');
const { getFileType, getUploadFolder, formatUploadResult } = require('../utils/file');

const uploadToCloudinary = async (file) => {
  const fileType = getFileType(file.mimetype);
  const folder = getUploadFolder(fileType);
  const resourceType = getResourceType(file.mimetype);
  
  const extension = file.originalname ? file.originalname.split('.').pop() : '';

  const b64 = Buffer.from(file.buffer).toString('base64');
  const dataURI = `data:${file.mimetype};base64,${b64}`;

  // Options cơ bản
  const uploadOptions = {
    folder,
    resource_type: resourceType,
    use_filename: true,
    unique_filename: true,
  };

  // Chỉ thêm format cho Excel, Word, và một số file đặc biệt (KHÔNG thêm cho PDF)
  const needsFormat = ['xlsx', 'xls', 'docx', 'doc', 'pptx', 'ppt'];
  if (needsFormat.includes(extension.toLowerCase())) {
    uploadOptions.format = extension;
  }

  const result = await cloudinary.uploader.upload(dataURI, uploadOptions);

  return formatUploadResult(result, fileType);
};

// Hàm bổ sung
const getResourceType = (mimetype) => {
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.startsWith('video/')) return 'video';
  return 'raw';
};

const uploadMultipleToCloudinary = async (files) => {
  const uploadPromises = files.map(file => uploadToCloudinary(file));
  return await Promise.allSettled(uploadPromises);
};

const deleteFromCloudinary = async (publicId) => {
  const result = await cloudinary.uploader.destroy(publicId);
  return result.result === 'ok';
};

const getFileDetails = async (publicId) => {
  return await cloudinary.api.resource(publicId);
};

module.exports = {
  uploadToCloudinary,
  uploadMultipleToCloudinary,
  deleteFromCloudinary,
  getFileDetails,
};