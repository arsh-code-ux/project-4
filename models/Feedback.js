const mongoose = require('mongoose');

const FeedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: [true, 'Please add a descriptive title'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters']
    },
    description: {
      type: String,
      required: [true, 'Please add a detailed description'],
      maxlength: [1000, 'Description cannot exceed 1000 characters']
    },
    category: {
      type: String,
      required: [true, 'Please select a category'],
      enum: {
        values: ['bug', 'feature_request', 'improvement', 'other'],
        message: 'Category must be: bug, feature_request, improvement, or other'
      }
    },
    rating: {
      type: Number,
      required: [true, 'Please provide a rating from 1 to 5 stars'],
      min: [1, 'Rating must be at least 1 star'],
      max: [5, 'Rating cannot exceed 5 stars']
    },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'planned', 'in_progress', 'resolved'],
      default: 'pending'
    },
    adminResponse: {
      type: String,
      trim: true,
      maxlength: [500, 'Admin response cannot exceed 500 characters']
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Feedback', FeedbackSchema);
