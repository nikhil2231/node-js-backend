const AppError = require('../utils/appError');
const User = require('./../models/userModel');
const createAsync = require('./../utils/createAsync');

const filterObj = (obj, ...allowedFields) => {
  const newObj = {};
  Object.keys(obj).forEach(field => {
    if (allowedFields.includes(field)) {
      newObj[field] = obj[field];
    }
  });

  return newObj;
};

exports.getAllUsers = createAsync(async (req, res) => {
  const users = await User.find().select('-loginAttempt');
  res.status(500).json({
    status: 'success',
    results: users.length,
    data: {
      users
    }
  });
});

exports.updateMe = createAsync(async (req, res, next) => {
  //If user tries to update password through this route show them an error
  if (
    req.body.password ||
    req.body.passwordConfirm ||
    req.body.currentPassword
  ) {
    return next(
      new AppError(
        'Wrong route for password change , Please visit /api/v1/users/updateMyPassword',
        401
      )
    );
  }
  //update user document
  //filter fields that arent allowed to prevent users from unauthorized access like a user creating role as admin
  const filteredBody = filterObj(req.body, 'name', 'email');
  const updatedUser = await User.findByIdAndUpdate(req.user.id, filteredBody, {
    new: true,
    runValidators: true
  });

  res.status(200).json({
    status: 'success',
    data: updatedUser
  });
});

exports.deleteMe = createAsync(async (req, res, next) => {
  await User.findByIdAndUpdate(req.user.id, { active: false });
  res.status(204).json({
    status: 'success',
    data: null
  });
});

exports.getUser = (req, res) => {
  res.status(500).json({
    status: 'error',
    message: 'This route is not yet defined!'
  });
};
exports.createUser = (req, res) => {
  res.status(500).json({
    status: 'error',
    message: 'This route is not yet defined!'
  });
};
exports.updateUser = (req, res) => {
  res.status(500).json({
    status: 'error',
    message: 'This route is not yet defined!'
  });
};
exports.deleteUser = (req, res) => {
  res.status(500).json({
    status: 'error',
    message: 'This route is not yet defined!'
  });
};
