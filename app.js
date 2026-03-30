const express = require('express');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const sanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');
const AppError = require('./utils/appError');
const errorHandler = require('./controllers/errorController');

const tourRouter = require('./routes/tourRoutes');
const userRouter = require('./routes/userRoutes');
const reviewRouter = require('./routes/reviewRoutes');

const app = express();

// 1) MIDDLEWARES

// Development logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Rate limiting
const limiter = rateLimit({
  max: 100,
  windowMs: 60 * 60 * 1000,
  message: 'Too many requests from this network, please try again later.'
});

//Body parser reading data from body object into like req.body
app.use(express.json({ limit: '10kb' }));

// Serving static files
app.use(express.static(`${__dirname}/public`));

// Limit requests from the same API
app.use('/api', limiter);

// Set security HTTP headers
app.use(helmet());
/*Sanitize data against NoSQL attacks
Sometimes users can inject malicious NoSQL queries into fields, potentially granting unauthorized access.
For example, during the login process, a user could pass the following query:
Body: {
email: {$gt: ''}
password: 12345
}
This malicious query could iterate through the database, attempting to match the password and potentially allowing unauthorized access.
Given that a database might contain thousands of users, the injected password could match any one of them.
To mitigate this risk, this middleware is designed to remove any '$' signs that could trigger such malicious queries. */
app.use(sanitize());

//Sanitize data against XSS attacks

app.use(xss());

// Prevent parameter pollution is required so a user don't put for eg"- two query fields like sort="duration" and sort="price"
//express will give an error and make an array of all the sort fields
// we can use this hpp middleware but it will only select the first value from the array but sometimes we also need to do
//like duration=5 and duration=7 in this case express will only select the first so we need to whitelist certain sort fields that can be at multiple places
app.use(
  hpp({
    whitelist: [
      'duration',
      'ratingsQuantity',
      'ratingsAverage',
      'maxGroupSize',
      'difficulty',
      'price'
    ]
  })
);

// Test middleware
app.use((req, res, next) => {
  console.log('Hello from the middleware 👋');
  next();
});

// Set request time
app.use((req, res, next) => {
  req.requestTime = new Date().toISOString();
  next();
});

// 3) ROUTES

// Mount routers
app.use('/api/v1/tours', tourRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/reviews', reviewRouter);

// Handle undefined routes
app.all('*', (req, res, next) => {
  next(new AppError(`Cannot find ${req.originalUrl} on the server`, 404));
});

// Global error handler
app.use(errorHandler);

module.exports = app;
