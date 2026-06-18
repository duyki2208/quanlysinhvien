# 📚 Student & Class Management System

> **Hệ thống quản lý lớp học, điểm số và điểm danh thông minh**  
> Full-stack web application | Node.js · React · MongoDB · Redis

---

## 📌 Giới thiệu

Đây là đồ án liên ngành xây dựng một **hệ thống quản lý lớp học toàn diện**, bao gồm:

- Quản lý người dùng phân quyền (Admin / Giáo viên / Sinh viên)
- Quản lý lớp học, thành viên và tài liệu học tập
- Điểm danh thông qua **mã QR Code** (quét QR realtime)
- Quản lý & thống kê điểm số, xuất Excel
- Thông báo realtime qua **WebSocket (Pusher)**
- Hỗ trợ upload file lên **Cloudinary**, gửi email OTP qua **Nodemailer**
- Containerized với **Docker**

---

## 🏗️ Kiến trúc hệ thống

```
project-doanliennganh/
├── be-class/       # Backend — Node.js + Express + MongoDB + Redis
└── fe-class/       # Frontend — React 19 + TypeScript + Vite + TailwindCSS
```

### Tech Stack

| Layer        | Technology                                              |
|--------------|---------------------------------------------------------|
| **Frontend** | React 19, TypeScript, Vite, TailwindCSS, Chart.js       |
| **Backend**  | Node.js, Express.js, MongoDB (Mongoose), Redis          |
| **Auth**     | JWT (Access Token + Refresh Token), bcrypt              |
| **Realtime** | Pusher (WebSocket), Bull Queue (background jobs)        |
| **Storage**  | Cloudinary (images/files), Multer (upload middleware)   |
| **Email**    | Nodemailer (OTP forgot password)                        |
| **DevOps**   | Docker, Docker Compose                                  |
| **Export**   | ExcelJS (xuất file điểm số .xlsx)                       |

---

## ✨ Tính năng chính

### 🔐 Xác thực & Phân quyền
- Đăng ký / Đăng nhập / Đăng xuất
- Quên mật khẩu qua OTP email (3 bước)
- JWT Access Token + Refresh Token (tự động gia hạn)
- Phân quyền 3 cấp: **Admin → Giáo viên → Sinh viên**

### 🏫 Quản lý Lớp học
- Admin tạo lớp, gán giáo viên, thêm/xóa sinh viên (đơn lẻ hoặc hàng loạt)
- Sinh viên tự join lớp bằng mã lớp
- Xem danh sách thành viên, xuất danh sách Excel

### 📊 Quản lý Điểm số
- Nhập điểm thành phần, tính điểm tổng kết tự động
- Nhập điểm hàng loạt (bulk create)
- Import điểm từ file Excel
- Xuất file Excel báo cáo điểm cả lớp
- Thống kê phân phối điểm (Chart.js)

### 📷 Điểm danh QR Code
- Giáo viên/Admin tạo mã QR điểm danh
- Sinh viên quét QR để điểm danh realtime (thư viện `@yudiel/react-qr-scanner`)
- Giáo viên điểm danh thủ công (manual attendance)
- Lịch sử điểm danh theo lớp / theo sinh viên
- Tự động hóa qua **Bull Queue** (điểm danh theo lịch)

### 📁 Tài liệu học tập
- Upload, quản lý tài liệu theo lớp
- Lưu trữ trên Cloudinary

### 🔔 Thông báo Realtime
- Pusher WebSocket tích hợp sẵn cho real-time notifications

---

## 🚀 Hướng dẫn cài đặt

### Yêu cầu môi trường

- Node.js >= 18.3.0
- MongoDB Atlas hoặc MongoDB local
- Redis (hoặc dùng Docker)
- Tài khoản Cloudinary, Pusher

### 1. Clone project

```bash
git clone https://github.com/duyki2208/quanlysinhvien.git
cd quanlysinhvien
```

### 2. Cài đặt Backend

```bash
cd be-class
npm install
```

Tạo file `.env` từ mẫu:

```env
PORT=3000
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/<dbname>
JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
REDIS_URL=redis://localhost:6379
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
PUSHER_APP_ID=your_pusher_app_id
PUSHER_KEY=your_pusher_key
PUSHER_SECRET=your_pusher_secret
PUSHER_CLUSTER=ap1
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```

Chạy backend:

```bash
npm run dev     # Development (nodemon)
npm start       # Production
```

### 3. Cài đặt Frontend

```bash
cd fe-class
npm install
```

Tạo file `.env`:

```env
VITE_API_URL=http://localhost:3000/api
VITE_PUSHER_KEY=your_pusher_key
VITE_PUSHER_CLUSTER=ap1
```

Chạy frontend:

```bash
npm run dev
```

### 4. Chạy với Docker

```bash
cd be-class
docker-compose up -d
```

Docker Compose sẽ khởi chạy:
- `cnpm_backend` — Node.js server (port 3000)
- `redis_cache` — Redis (port 6379)

---

## 📡 API Endpoints (tóm tắt)

| Module        | Endpoint prefix       | Mô tả                              |
|---------------|-----------------------|------------------------------------|
| **User**      | `/api/user`           | Auth, CRUD người dùng, phân quyền  |
| **Class**     | `/api/class`          | CRUD lớp, điểm danh, điểm số      |
| **QR**        | `/api/qr`             | Tạo & quản lý QR Code điểm danh   |
| **Upload**    | `/api/upload`         | Upload file lên Cloudinary         |
| **Excel**     | `/api/excel-grade`    | Import điểm từ Excel               |
| **Document**  | `/api/documents`      | Quản lý tài liệu học tập           |

> 📎 Xem chi tiết API tại thư mục [`be-class/src/Routers/`](./be-class/src/Routers/)

---

## 📂 Cấu trúc thư mục Backend

```
be-class/
├── src/
│   ├── Controllers/      # Xử lý logic nghiệp vụ
│   ├── Model/            # Mongoose schemas (User, Class, QR, Grade, Document, Notification)
│   ├── Routers/          # Định nghĩa routes API
│   ├── middleware/        # Auth, validation, error handling
│   ├── services/         # Email service, external APIs
│   ├── utils/            # Redis, seed data, helpers
│   ├── jobs/             # Bull Queue jobs (điểm danh tự động)
│   ├── validations/      # Joi validation schemas
│   └── websocket/        # WebSocket handlers
├── app.js
├── index.js
├── Dockerfile
└── docker-compose.yml
```

---

