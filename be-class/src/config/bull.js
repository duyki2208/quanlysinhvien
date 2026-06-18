require('dotenv').config();
const Bull = require('bull');

function createQueue(name) {
  return new Bull(name, {
    redis: {
      host: 'localhost',
      port: process.env.REDIS_PORT,
    },
  });
}

module.exports = createQueue;
