const { UPLOAD_CONFIG } = require("./constants");

const getFileType = (mimetype) => {
    if (UPLOAD_CONFIG.ALLOWED_IMAGES.includes(mimetype)) return 'image';
    if (UPLOAD_CONFIG.ALLOWED_DOCUMENTS.includes(mimetype)) return 'document';
    return null;
};

const getUploadFolder = (fileType) => {
    return fileType === 'image' 
        ? UPLOAD_CONFIG.FOLDERS.IMAGES 
        : UPLOAD_CONFIG.FOLDERS.DOCUMENTS;
};

const validateFile = (file) => {
    if (!file) {
        return 'No file provided';
    }

    const fileType = getFileType(file.mimetype);
    if (!fileType) {
        return 'File type not allowed';
    }

    if (file.size > UPLOAD_CONFIG.MAX_FILE_SIZE) {
        return `File size must be less than ${UPLOAD_CONFIG.MAX_FILE_SIZE / 1024 / 1024}MB`;
    }

    return null;
};

const formatUploadResult = (result, fileType) => ({
    public_id: result.public_id,
    url: result.secure_url,
    format: result.format,
    size: result.bytes,
    type: fileType,
    created_at: result.created_at,
});

module.exports = {
    getFileType,
    getUploadFolder,
    validateFile,
    formatUploadResult,
};