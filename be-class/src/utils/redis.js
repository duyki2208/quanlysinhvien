const { createClient } =  require('redis');
const dotenv = require("dotenv");
dotenv.config();

const redisCacheClient = createClient({
    // url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`
    url: "redis://localhost:6379" // Adjust as necessary
});

const connectRedis = async () => {
  await redisCacheClient.connect();
};

redisCacheClient.on('connect', () => {
  console.log('REDIS: Connected cache_server: ', `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`);
});

redisCacheClient.on('reconnecting', () => {
  console.log('REDIS: Retry reconnecting: ', `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`);
});

redisCacheClient.on('error', (err) => {
  console.log('REDIS: Error', err.message);
  // console.log("REDIS: Retry Reconnected: ", getConfig("REDIS_URI"));
});

const cacheHelper = {
  async setKeyValueExpire(
    key,
    data,
    expireInSeconds = 7 * 24 * 60 * 60
  ){
    const encodeData = typeof data === 'string' ? data : JSON.stringify(data);
    await redisCacheClient.setEx(`c:${key}`, expireInSeconds, encodeData);
  },
  async setKeyValue(key, data) {
    const encodeData = typeof data === 'string' ? data : JSON.stringify(data);
    await redisCacheClient.set(`c:${key}`, encodeData);
  },
  async getKey(key) {
    const data = await redisCacheClient.get(`c:${key}`);
    if (data && typeof data === 'string' && (data[0] === '{' || data[0] === '[')) {
      try {
        return JSON.parse(data);
      } catch (e) {
        return data;
      }
    }
    return data;
  },

  async delKey(key) {
    await redisCacheClient.del(`c:${key}`);
  },

  async delMultiKey(keys) {
    if (!_.isArray(keys) || !keys.length) return;
    await redisCacheClient.del(keys.map(key => `c:${key}`));
  },

  async getKeyIfNotDoSet(
    key,
    handlerReturnData,
    expireInSeconds
  ) {
    const _key = String(key);
    let data = await cacheHelper.getKey(`${_key}`);
    if (!data) {
      data = await handlerReturnData();
      if (data) {
        expireInSeconds ?
          await cacheHelper.setKeyValueExpire(`${_key}`, data, expireInSeconds) :
          await cacheHelper.setKeyValue(`${_key}`, data);
      }
    }
    if (typeof data === 'string' && (data[0] === '{' || data[0] === '[')) {
      try {
        return JSON.parse(data);
      } catch (e) {
        return data;
      }
    }
    return data;
  },
  async hasKey(key) {
    return await redisCacheClient.exists(`c:${key}`);
  },
  async getTTLByKey(key) {
    return await redisCacheClient.ttl(`c:${key}`);
  },
  async getKeyNames(key){
    return await redisCacheClient.keys(`c:${key}`);
  },
  async healthCheck() {
    try {
      const response = await redisCacheClient.ping();
      if (response === 'PONG') {
        return 'Redis is up and running.';
      } else {
        throw new Error(`Redis healthcheck failed: ${response}`);
      }
    } catch (err) {
      throw new Error(`Redis healthcheck failed: ${err.message}`);
    }
  }
};


module.exports = {
  redisCacheClient,
  connectRedis,
  cacheHelper
};