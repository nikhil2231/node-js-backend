const jsonwebToken = require('jsonwebtoken');
const { promisify } = require('util');
const crypto = require('crypto');
const User = require('../models/userModel');
const AppError = require('../utils/appError');
const createAsync = require('../utils/createAsync');
const sendEmail = require('../utils/email');

const signToken = id => {
  return jsonwebToken.sign({ id }, process.env.JWT_TOKEN, {
    expiresIn: process.env.JWT_EXPIRES_IN
  });
};

const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);

  const cookieOptions = {
    expires: new Date(
      Date.now() + process.env.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000
    ),
    httpOnly: true
  };

  if (process.env.NODE_ENV === 'production') {
    cookieOptions.secure = true;
  }

  user.password = undefined;
  user.loginAttempt = undefined;

  res.cookie('jwt', token, cookieOptions);

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user
    }
  });
};

exports.signup = createAsync(async (req, res, next) => {
  const {
    name,
    email,
    password,
    passwordConfirm,
    passwordChangedAt,
    role
  } = req.body;

  const newUser = await User.create({
    name,
    email,
    password,
    passwordConfirm,
    passwordChangedAt,
    role
  });

  // Exclude the "loginAttempt" field from the response
  newUser.loginAttempt = undefined;

  createSendToken(newUser, 201, res);
});

exports.login = createAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Please provide email and password', 400));
  }

  const user = await User.findOne({ email }).select('+password +loginAttempt');

  if (!user) {
    return next(new AppError('Incorrect Password or Email', 401));
  }

  if (!(await user.correctPassword(password, user.password))) {
    if (user.loginAttempt && user.loginAttempt >= 5) {
      user.lockUntil = Date.now() + 60 * 1 * 1000; // Lock the user for 1 minute
      await user.save();
      return next(
        new AppError(
          'Too many unsuccessful attempts, please try again after an hour',
          429
        )
      );
    }

    user.loginAttempt = (user.loginAttempt || 0) + 1;
    await user.save();

    return next(new AppError('Incorrect Password or Email', 401));
  }

  if (user.lockUntil && user.lockUntil > Date.now()) {
    return next(
      new AppError(
        'Too many unsuccessful attempts, please try again after an hour',
        429
      )
    );
  }

  // Reset loginAttempt and lockUntil since the login was successful
  user.loginAttempt = 0;
  user.lockUntil = undefined;
  await user.save();

  createSendToken(user, 200, res);
});

exports.protect = createAsync(async (req, res, next) => {
  // Step 1: Get the token from the Authorization header.
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }
  //Step 2: if no token has been found or if its null return error.

  if (!token) {
    return next(new AppError('You are not logged in', 401));
  }
  //step 3: verify the token
  // the promisify function is used to convert the jsonwebToken.verify method, which accepts a callback function, into a Promise-based function. This is done to simplify the use of asynchronous code and allow the function to be used with the await keyword.
  const decode = await promisify(jsonwebToken.verify)(
    token,
    process.env.JWT_TOKEN
  );

  //step 4: we need to be sure the user still exists in the database as some unwanted user can store the token and pass it.
  const currentUser = await User.findById(decode.id);

  if (!currentUser) {
    return next(
      new AppError('The user belonging to this token does not exist', 401)
    );
  }

  //step 5: we need to be sure that the password was not changed since the token was issued.
  console.log(decode);
  if (currentUser.changedPasswordAfter(decode.iat)) {
    next(
      new AppError('Password was changed recently, Please login again', 401)
    );
  }

  req.user = currentUser;
  next();
});

exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw next(
        new AppError(
          'You do not have permission to perform this operation',
          403
        )
      );
    }
    next();
  };
};

exports.forgotPassword = createAsync(async (req, res, next) => {
  //find the user with the email associated with the password
  const user = await User.findOne({ email: req.body.email });
  console.log(user, req.body.email);
  if (!user) {
    next(new AppError('No user found with this email', 404));
  }

  // we modified a data and now we need to save it
  const resetToken = user.createPasswordResetToken();

  console.log(resetToken);
  //need to save the new data with all the validators turned off as it treats it as a newly created data
  await user.save({ validateBeforeSave: false });

  const resetURL = `${req.protocol}://${req.get(
    'host'
  )}/api/v1/users/resetPassword/${resetToken}`;

  const message = `Forgot your password? submit a Patch request with your new password and passwordConfirm to: ${resetURL}`;

  try {
    await sendEmail({
      email: user.email,
      subject: 'Your password reset token (valid for 10 minutes)',
      message
    });

    res.status(200).json({
      status: 'success',
      message: 'token sent to email'
    });
  } catch (err) {
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });
    return next(
      new AppError('there was an error sending email , try again later', 500)
    );
  }
});

exports.resetPassword = createAsync(async (req, res, next) => {
  //step 1 : Get user Based on the token.
  const hashedToken = crypto
    .createHash('sha256')
    .update(req.params.token)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() }
  });

  //step2: If token has not been expired and there is user then set the new password.

  if (!user) {
    return next(new AppError('Token has been expired', 400));
  }

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;

  await user.save();

  //step3: Update changedPasswordAt for the user.

  //step4: Login the user and send JWT.

  const token = signToken(user._id);

  res.status(200).json({
    status: 'success',
    token
  });
});

exports.updatePassword = createAsync(async (req, res, next) => {
  //step 1: get user from the collection;
  const user = await User.findById(req.user.id).select('+password');

  if (!user) {
    return next(new AppError('No user found', 404));
  }

  const comparePassword = await user.correctPassword(
    req.body.currentPassword,
    user.password
  );

  if (!comparePassword) {
    return next(new AppError('Password Does not Match', 401));
  }

  user.password = req.body.password;
  user.confirmPassword = req.body.passwordConfirm;
  const savedUser = await user.save();

  if (savedUser) {
    const token = signToken(user._id);

    res.status(200).json({
      status: 'success',
      token
    });
  }
});
