FROM node:18-slim AS deps

WORKDIR /app

COPY package*.json ./

RUN npm install --only=production

FROM node:18-slim AS dev-deps
WORKDIR /app
COPY package*.json ./
RUN npm install

FROM node:18-slim AS runner

# Thiết lập NODE_ENV production để tối ưu hiệu năng
ENV NODE_ENV=production

WORKDIR /app

# Copy node_modules từ stage deps
COPY --from=deps /app/node_modules ./node_modules

# Copy toàn bộ source code
COPY . .

# Expose cổng chạy server
EXPOSE 3000

# Chạy server
CMD ["node", "index.js"]
