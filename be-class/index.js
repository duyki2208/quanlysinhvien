const http = require("http");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const app = require("./app");

dotenv.config();

const port = 4002;

const server = http.createServer(app);

server.listen(port,  async () => {
  console.log(`HTTP + WebSocket server running on port: ${port}`);
});
 