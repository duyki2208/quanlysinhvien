const Joi = require("joi");
const { ROLES } = require("../../utils/constants");
const password = Joi.string()
  .required()
  .min(6)
  .max(50)
  .trim()
  .strict()
  .messages({
    "required": "Vui lòng nhập mật khẩu",
    "string.max": "Mật khẩu tối đa 50 kí tự",
    "string.min": "Mật khẩu tối thiểu 6 kí tự",
  });

const role = Joi.string()
  .valid(...Object.values(ROLES))
  .required()
  .trim()

const email = Joi.string().required().email().trim().strict().messages({
  "required": `Vui lòng nhập email`,
  "string.email": "Vui lòng nhập đúng email",
});
const name = Joi.string().required().trim().strict().messages({
  "required": "Vui lòng nhập người dùng",
});
const phone = Joi.string().required().min(9).max(12).trim().strict().messages({
  "required": "Vui lòng nhập số điện thoại",
  "string.max": "Số điện thoại tối đa 12 kí tự",
  "string.min": "Số điện thoại tối thiểu 9 kí tự",
});

 

module.exports = {
  password,
  email,
  name,
  phone,
  role
};
