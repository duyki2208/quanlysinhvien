const { mongoose } = require("mongoose");
const { cacheHelper } = require("./redis");
const crypto = require('crypto');


const helper = {
  getMongoId(id) {
    return new mongoose.Types.ObjectId(id);
  },
  kiemTraTuKhoa(value, danhSachTuKhoa) {
    return danhSachTuKhoa.some(keyword => value.includes(keyword));
  },
  convertTimeQuery(startDate, endDate) {
    const timeStart = startDate ? new Date(startDate) : new Date();
    timeStart.setHours(0, 0, 0, 0);

    const timeEnd = endDate ? new Date(endDate) : new Date();
    timeEnd.setHours(23, 59, 59, 999);

    return {
      startDate: timeStart,
      endDate: timeEnd,
    };
  },
  async requestOTP(cacheKey, ttlPerSeconds) {
    const cacheCode = await cacheHelper.getKey(cacheKey);
    const result = {};
    if (!cacheCode) {
      const code = helper.generate(6, {
        digits: true,
        lowerCaseAlphabets: false,
        upperCaseAlphabets: false,
        specialChars: false,
      });
       await cacheHelper.getKeyIfNotDoSet(
        cacheKey,
        async () => code,
        ttlPerSeconds ||  5 * 60 
      );
      result.code = code;
    } else {
      ttlPerSeconds = await cacheHelper.getTTLByKey(cacheKey);
    }

    result.isSend = !!cacheCode;
    result.ttlPerSeconds = ttlPerSeconds ||  5 * 60 ;
    return result;
  },
  generate: function (
    length,
    options
  ) {
    length = length || 10;
    const generateOptions = options || {};

    generateOptions.digits = Object.prototype.hasOwnProperty.call(generateOptions, 'digits') ? options.digits : true
    generateOptions.lowerCaseAlphabets = Object.prototype.hasOwnProperty.call(generateOptions, 'lowerCaseAlphabets') ? options.lowerCaseAlphabets : true
    generateOptions.upperCaseAlphabets = Object.prototype.hasOwnProperty.call(generateOptions, 'upperCaseAlphabets') ? options.upperCaseAlphabets : true
    generateOptions.specialChars = Object.prototype.hasOwnProperty.call(generateOptions, 'specialChars') ? options.specialChars : true

    const allowsChars = ((generateOptions.digits || '')) +
      ((generateOptions.lowerCaseAlphabets || '')) +
      ((generateOptions.upperCaseAlphabets || '')) +
      ((generateOptions.specialChars || '') );

    let otp = '';

    while (otp.length < length) {
      const charIndex = crypto.randomInt(0, allowsChars.length)
      if (otp.length === 0 && generateOptions?.digits === true && allowsChars[charIndex] === '0') {
        continue
      }
      otp += allowsChars[charIndex]
    }

    return otp
  },
  generaUniCode: function (length) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, length || 10);
  },
};

module.exports = {
  helper,
};
