const WHITELIST_DOMAINS = ["http://www.w3.org", "http://localhost:5173", "https://iot-fe-alpha.vercel.app"];
const STATUS_RESPONSE = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,
}

const TYPE_NOTI = {
  HIGH_HEART_RATE: 'HIGH_HEART_RATE',
  LOW_HEART_RATE: 'LOW_HEART_RATE',
  HIGH_TEMPERATURE: 'HIGH_TEMPERATURE',
  LOW_TEMPERATURE: 'LOW_TEMPERATURE',
  HIGH_PPM: 'HIGH_PPM',
  LOW_PPM: 'LOW_PPM',
}

const ROLES ={
  STUDENT: 'student',
  TEACHER: 'teacher',
  ADMIN: 'admin',
}

const TYPE_QR = {
  ATTENDANCE: 'attendance',
  JOIN: 'join_class',
} 

const UPLOAD_CONFIG = {
  MAX_FILE_SIZE: 20 * 1024 * 1024, // 10MB
  ALLOWED_IMAGES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  ALLOWED_DOCUMENTS: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
  FOLDERS: {
    IMAGES: 'uploads/images',
    DOCUMENTS: 'uploads/documents',
  },
};

module.exports = {
  WHITELIST_DOMAINS,
  STATUS_RESPONSE,
  TYPE_NOTI,
  ROLES,
  TYPE_QR,
  UPLOAD_CONFIG,
};
