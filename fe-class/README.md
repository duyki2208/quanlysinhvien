# 🎨 Frontend — Class Management System

> React 19 · TypeScript · Vite · TailwindCSS

---

## 📦 Tech Stack

| Package                  | Phiên bản | Mục đích                            |
|--------------------------|-----------|-------------------------------------|
| React                    | ^19.0.0   | UI framework                        |
| TypeScript               | ^5.8.2    | Type safety                         |
| Vite                     | ^6.2.0    | Build tool & dev server             |
| TailwindCSS              | ^4.0.9    | Utility-first CSS                   |
| React Router DOM         | ^7.2.0    | Client-side routing                 |
| Axios                    | ^1.8.1    | HTTP client                         |
| Chart.js + react-chartjs-2 | ^4.4.8  | Biểu đồ thống kê điểm              |
| Pusher-js                | ^8.4.0    | Realtime WebSocket notifications    |
| @yudiel/react-qr-scanner | ^2.3.1    | Quét mã QR điểm danh               |
| Lucide-react             | ^0.518.0  | Icon library                        |
| React Toastify           | ^11.0.5   | Toast notifications                 |

---

## 🚀 Cài đặt & Chạy

```bash
# Cài đặt dependencies
npm install

# Chạy development server
npm run dev

# Build production
npm run build

# Preview production build
npm run preview

# Lint
npm run lint
```

---

## 📁 Cấu trúc thư mục

```
fe-class/
├── public/
├── src/
│   ├── api/           # Axios API calls (user, class, QR, grade...)
│   ├── components/    # UI components tái sử dụng
│   ├── pages/         # Page-level components
│   ├── router/        # React Router config & protected routes
│   ├── hook/          # Custom React hooks
│   ├── types/         # TypeScript type definitions
│   ├── utils/         # Helper functions
│   ├── styles/        # Global styles
│   ├── constants.ts   # App-wide constants
│   ├── websocket.ts   # Pusher WebSocket setup
│   └── App.tsx        # Root component
├── index.html
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
└── vercel.json        # Vercel deployment config
```

---

## 🌐 Deploy

Project được cấu hình deploy trên **Vercel** (`vercel.json` đã cấu hình SPA fallback).

```json
// vercel.json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/" }]
}
```

---

## ⚙️ Environment Variables

Tạo file `.env` tại root thư mục `fe-class/`:

```env
VITE_API_URL=http://localhost:3000/api
VITE_PUSHER_KEY=your_pusher_key
VITE_PUSHER_CLUSTER=ap1
```
