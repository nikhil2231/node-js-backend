const AppError = require('../utils/appError');

const handleCastErrorDB = err => {
  const message = `Invalid ${err.path}: ${err.value}.`;
  return new AppError(message, 400);
};
const handleDuplicateError = err => {
  const message = `Duplicate field value "${
    err.keyValue.name
  }", Please use another name instead instead`;
  return new AppError(message, 400);
};

const validationError = err => {
  const allErrors = Object.values(err.errors).map(items => items.message);

  const message = `Invalid Input Data. ${allErrors.join('. ')} `;
  return new AppError(message, 400);
};

const jsonWebTokenError = () => {
  return new AppError('Invalid Token Login Again', 401);
};

const tokenExpiredError = () => {
  return new AppError('Your Token has been expired , Please login again', 401);
};
const sendErrorDev = (err, res) => {
  res.status(err.statusCode).json({
    status: err.status,
    message: err.message,
    error: err,
    stack: err.stack
  });
};

const sendErrorProd = (err, res) => {
  if (err.isOperational) {
    res.status(err.statusCode).json({
      status: err.status,
      message: err.message
    });
  } else {
    res.status(500).json({
      status: 'error',
      message: 'Something Went Wrong'
    });
  }
};

module.exports = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(err, res);
  } else if (process.env.NODE_ENV === 'production ') {
    let error = Object.create(err);

    if (err.name === 'CastError') error = handleCastErrorDB(error);
    if (err.code === 11000) error = handleDuplicateError(error);
    if (err.name === 'ValidationError') error = validationError(error);
    if (err.name === 'JsonWebTokenError') error = jsonWebTokenError();
    if (err.name === 'TokenExpiredError') error = tokenExpiredError();

    sendErrorProd(error, res);
  }
};
