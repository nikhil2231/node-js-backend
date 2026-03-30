const Reviews = require('../models/reviewModel');

const catchAsync = require('../utils/createAsync');

exports.getAllReviews = catchAsync(async (req, res, next) => {
  let query = {};

  if (req.params.tourId) {
    query = { tour: req.params.tourId };
  }

  const reviews = await Reviews.find(query);

  res.status(200).json({
    message: 'Success',
    results: reviews.length,
    data: {
      reviews
    }
  });
});


exports.createReview = catchAsync(async (req, res, next) => {
  if (!req.body.tour) req.body.tour = req.params.tourId;
  if (!req.body.user) req.body.user = req.user.id;

  const existingReview = await Reviews.findOne({
    user: req.body.user,
    tour: req.body.tour
  });
 
  console.log(req.body.user, req.body.tour)


  if (existingReview) {
    existingReview.rating = req.body.rating;
    existingReview.review = req.body.review;
    await existingReview.save();

    res.status(201).json({
      message: 'success',
      data: {
        review: existingReview
      }
    });
  } else {
    const newReview = await Reviews.create(req.body);

    res.status(201).json({
      message: 'success',
      data: {
        newReview
      }
    });
  }
});
