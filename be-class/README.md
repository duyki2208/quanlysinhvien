# ⚙️ Backend — Class Management System

> Node.js · Express · MongoDB · Redis · Docker

---

## 📦 Tech Stack

| Package       | Phiên bản  | Mục đích                                     |
|---------------|------------|----------------------------------------------|
| Express.js    | ^4.18.2    | Web framework                                |
| Mongoose      | ^7.4.2     | MongoDB ODM                                  |
| Redis         | ^5.0.1     | Caching, session, token blacklist            |
| Bull          | ^4.16.5    | Job queue (background attendance jobs)       |
| JWT           | ^9.0.1     | Access Token + Refresh Token authentication  |
| bcrypt        | ^5.1.1     | Password hashing                             |
| Cloudinary    | ^2.7.0     | Cloud storage cho file/ảnh                  |
| Multer        | ^2.0.2     | File upload middleware                       |
| Nodemailer    | ^7.0.5     | Gửi email OTP                               |
| Pusher        | ^5.2.0     | Realtime WebSocket server                    |
| ExcelJS       | ^4.4.0     | Xuất file Excel điểm số                     |
| QRCode        | ^1.5.4     | Tạo mã QR điểm danh                        |
| Joi           | ^17.12.3   | Request validation                           |
| Nodemon       | ^3.0.1     | Auto-restart trong development               |

---

## 🚀 Cài đặt & Chạy

```bash
# Cài đặt dependencies
npm install

# Development (auto-reload)
npm run dev

# Production
npm start
```

---

## 🐳 Docker

```bash
# Build và chạy container
docker-compose up -d

# Xem logs
docker-compose logs -f app

# Dừng
docker-compose down
```

Services:
- `cnpm_backend` — Node.js app (port 3000)
- `redis_cache` — Redis (port 6379)

---

## ⚙️ Environment Variables

```env
PORT=3000
NODE_ENV=development

# MongoDB
MONGO_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/<db>

# JWT
JWT_ACCESS_SECRET=your_secret
JWT_REFRESH_SECRET=your_refresh_secret
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d

# Redis
REDIS_URL=redis://localhost:6379

# Cloudinary
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

# Pusher
PUSHER_APP_ID=...
PUSHER_KEY=...
PUSHER_SECRET=...
PUSHER_CLUSTER=ap1

# Email
EMAIL_USER=your@gmail.com
EMAIL_PASS=your_app_password
```

---

## 📡 API Reference

### 🔐 User — `/api/user`

| Method | Endpoint                        | Auth    | Mô tả                        |
|--------|---------------------------------|---------|------------------------------|
| POST   | `/sign-up`                      | ❌       | Đăng ký                      |
| POST   | `/sign-in`                      | ❌       | Đăng nhập                    |
| POST   | `/forgot-password/request`      | ❌       | Gửi OTP qua email            |
| POST   | `/forgot-password/confirm`      | ❌       | Xác nhận OTP                 |
| POST   | `/forgot-password`              | ❌       | Đặt lại mật khẩu             |
| POST   | `/refresh`                      | ❌       | Làm mới access token         |
| POST   | `/logout`                       | ✅ User  | Đăng xuất                    |
| PATCH  | `/update-user/:id`              | ✅ User  | Cập nhật thông tin           |
| GET    | `/get-detail/:id`               | ✅ User  | Xem thông tin chi tiết       |
| GET    | `/get-all`                      | ✅ Admin | Danh sách tất cả user        |
| GET    | `/students`                     | ✅ Admin | Danh sách sinh viên          |
| GET    | `/teachers`                     | ✅ Admin | Danh sách giáo viên          |
| DELETE | `/delete/:id`                   | ✅ Admin | Xóa user                     |

### 🏫 Class — `/api/class`

| Method | Endpoint                                    | Auth      | Mô tả                         |
|--------|---------------------------------------------|-----------|-------------------------------|
| GET    | `/by-admin`                                 | ✅ Admin   | Danh sách lớp (admin)         |
| POST   | `/admin/create`                             | ✅ Admin   | Tạo lớp                       |
| POST   | `/admin/:classId/teacher`                   | ✅ Admin   | Gán giáo viên                 |
| POST   | `/admin/:classId/students`                  | ✅ Admin   | Thêm nhiều sinh viên          |
| DELETE | `/admin/:classId/student/:studentId`        | ✅ Admin   | Xóa sinh viên khỏi lớp        |
| POST   | `/:id/join`                                 | ✅ User    | Sinh viên tự join lớp         |
| GET    | `/:id/members`                              | ✅ User    | Danh sách thành viên lớp      |
| GET    | `/:id/download`                             | ✅ Admin   | Xuất Excel danh sách          |

### 📊 Grade — `/api/class/:classId/grades`

| Method | Endpoint                                | Auth    | Mô tả                     |
|--------|-----------------------------------------|---------|---------------------------|
| POST   | `/:classId/grades`                      | ✅ Admin | Nhập điểm một sinh viên   |
| POST   | `/:classId/grades/multiple`             | ✅ Admin | Nhập điểm hàng loạt       |
| POST   | `/:classId/calculate-grades/:studentId` | ✅ Admin | Tính điểm tổng kết        |
| POST   | `/:classId/calculate-grades`            | ✅ Admin | Tính điểm cả lớp          |
| GET    | `/:classId/grades/:studentId`           | ✅ User  | Xem điểm sinh viên        |
| GET    | `/:classId/grades`                      | ✅ Admin | Danh sách điểm lớp        |
| GET    | `/:classId/export-grades`               | ✅ Admin | Xuất Excel điểm           |

### 📷 QR — `/api/qr`

| Method | Endpoint                     | Auth    | Mô tả                     |
|--------|------------------------------|---------|---------------------------|
| POST   | `/`                          | ✅ Admin | Tạo QR điểm danh          |
| POST   | `/history`                   | ✅ User  | Lưu lịch sử quét QR       |
| GET    | `/history/user/:userId`      | ✅ User  | Lịch sử theo sinh viên    |
| GET    | `/history/class/:classId`    | ✅ User  | Lịch sử theo lớp          |

---

## 📁 Cấu trúc thư mục

```
be-class/src/
├── Controllers/       # Business logic handlers
├── Model/             # Mongoose schemas
│   ├── User.js
│   ├── Class.js
│   ├── Grade.js
│   ├── QR.js
│   ├── Document.js
│   └── Notification.js
├── Routers/           # Express routes
├── middleware/        # Auth, validation, error handling
├── services/          # EmailService, external integrations
├── utils/             # Redis helper, seed data
├── jobs/              # Bull Queue background jobs
├── validations/       # Joi schemas
└── websocket/         # Pusher WebSocket handlers
```
