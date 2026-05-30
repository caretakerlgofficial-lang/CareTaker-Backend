const Joi = require('joi');

const validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map(d => d.message);
      return res.status(400).json({ error: 'Validation failed', details: errors });
    }
    next();
  };
};

const schemas = {
  register: Joi.object({
    full_name: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    phone: Joi.string().pattern(/^[6-9]\d{9}$/).required().messages({
      'string.pattern.base': 'Please provide a valid Indian phone number'
    }),
    registration_id: Joi.string().min(5).max(20).required(),
    password: Joi.string().min(6).max(100).required(),
    hostel: Joi.string().optional(),
    role: Joi.string().valid('student', 'admin', 'driver').default('student')
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  }),

  storageBooking: Joi.object({
    pickup_date: Joi.date().min('now').required(),
    pickup_time: Joi.string().required(),
    pickup_location: Joi.string().required(),
    extra_items: Joi.array().items(Joi.object({
      name: Joi.string().required(),
      quantity: Joi.number().integer().min(1).required()
    })).default([]),
    extra_days: Joi.number().integer().min(0).default(0),
    utr_number: Joi.string().min(6).max(30).required()
  }),

  shuttleBooking: Joi.object({
    pickup_location: Joi.string().required(),
    destination: Joi.string().required(),
    travel_date: Joi.date().min('now').required(),
    travel_time: Joi.string().required(),
    passengers: Joi.number().integer().min(1).max(6).default(1),
    utr_number: Joi.string().min(6).max(30).required()
  })
};

module.exports = { validate, schemas };
