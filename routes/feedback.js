const express = require('express');
const Feedback = require('../models/Feedback');
const { protect, authorize } = require('../middleware/auth');
const { validateFeedback } = require('../middleware/validator');

const router = express.Router();

/**
 * @route   POST /api/feedback
 * @desc    Submit new feedback
 * @access  Private
 */
router.post('/', protect, validateFeedback, async (req, res, next) => {
  try {
    const { title, description, category, rating } = req.body;

    const feedback = await Feedback.create({
      user: req.user._id,
      title,
      description,
      category,
      rating
    });

    // Populate user info for response
    const populatedFeedback = await Feedback.findById(feedback._id).populate('user', 'username email');

    res.status(201).json({
      success: true,
      data: populatedFeedback
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/feedback/stats
 * @desc    Get aggregated feedback statistics
 * @access  Private
 */
router.get('/stats', protect, async (req, res, next) => {
  try {
    const matchQuery = {};

    // Standard users only get stats of their own feedback; Admins get global stats
    if (req.user.role !== 'admin') {
      matchQuery.user = req.user._id;
    }

    // 1. Overall stats
    const stats = await Feedback.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalFeedbacks: { $sum: 1 },
          averageRating: { $avg: '$rating' }
        }
      }
    ]);

    // 2. Count by category
    const categoryStats = await Feedback.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      }
    ]);

    // 3. Count by status
    const statusStats = await Feedback.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const result = {
      total: stats[0] ? stats[0].totalFeedbacks : 0,
      averageRating: stats[0] ? parseFloat(stats[0].averageRating.toFixed(1)) : 0,
      categories: {
        bug: 0,
        feature_request: 0,
        improvement: 0,
        other: 0
      },
      statuses: {
        pending: 0,
        under_review: 0,
        planned: 0,
        in_progress: 0,
        resolved: 0
      }
    };

    // Populate category counts
    categoryStats.forEach(item => {
      if (item._id in result.categories) {
        result.categories[item._id] = item.count;
      }
    });

    // Populate status counts
    statusStats.forEach(item => {
      if (item._id in result.statuses) {
        result.statuses[item._id] = item.count;
      }
    });

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/feedback
 * @desc    Get all feedback (Admin: all, User: only their own) with filtering/sorting
 * @access  Private
 */
router.get('/', protect, async (req, res, next) => {
  try {
    let query;
    const reqQuery = { ...req.query };

    // Fields to exclude from direct matching
    const removeFields = ['select', 'sort', 'page', 'limit', 'search'];
    removeFields.forEach(param => delete reqQuery[param]);

    // Filter construction
    let queryStr = JSON.stringify(reqQuery);
    
    // Create operators ($gt, $gte, etc.)
    queryStr = queryStr.replace(/\b(gt|gte|lt|lte|in)\b/g, match => `$${match}`);
    
    let parsedQuery = JSON.parse(queryStr);

    // Enforce user restrictions (users only see their own feedback, admins see all)
    if (req.user.role !== 'admin') {
      parsedQuery.user = req.user._id;
    }

    // Add search term matching (case insensitive search in title or description)
    if (req.query.search) {
      parsedQuery.$or = [
        { title: { $regex: req.query.search, $options: 'i' } },
        { description: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    query = Feedback.find(parsedQuery).populate('user', 'username email role');

    // Sorting options (default: newest first)
    if (req.query.sort) {
      const sortBy = req.query.sort.split(',').join(' ');
      query = query.sort(sortBy);
    } else {
      query = query.sort('-createdAt');
    }

    // Execute query
    const feedbacks = await query;

    res.status(200).json({
      success: true,
      count: feedbacks.length,
      data: feedbacks
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/feedback/:id
 * @desc    Get single feedback
 * @access  Private
 */
router.get('/:id', protect, async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.id || req.params.id).populate('user', 'username email role');

    if (!feedback) {
      return res.status(404).json({
        success: false,
        error: `Feedback not found with id of ${req.params.id}`
      });
    }

    // Make sure user owns feedback or is admin
    if (feedback.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to view this feedback entry'
      });
    }

    res.status(200).json({
      success: true,
      data: feedback
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PUT /api/feedback/:id
 * @desc    Update feedback (User: only titles/desc if pending; Admin: status/reply)
 * @access  Private
 */
router.put('/:id', protect, async (req, res, next) => {
  try {
    let feedback = await Feedback.findById(req.params.id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        error: `Feedback not found with id of ${req.params.id}`
      });
    }

    // Check authorization: must own feedback or be admin
    if (feedback.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to edit this feedback entry'
      });
    }

    // Role-based editing logic
    if (req.user.role === 'admin') {
      // Admins can update: status, adminResponse
      const { status, adminResponse } = req.body;
      
      if (status) feedback.status = status;
      if (adminResponse !== undefined) feedback.adminResponse = adminResponse;
      
      await feedback.save();
    } else {
      // Standard users can edit: title, description, category, rating
      // BUT only if status is still pending!
      if (feedback.status !== 'pending') {
        return res.status(400).json({
          success: false,
          error: `Cannot modify feedback once it is under active review (Status: ${feedback.status})`
        });
      }

      const { title, description, category, rating } = req.body;

      if (title) feedback.title = title;
      if (description) feedback.description = description;
      if (category) feedback.category = category;
      if (rating) feedback.rating = rating;

      await feedback.save();
    }

    // Populate for final return
    feedback = await Feedback.findById(feedback._id).populate('user', 'username email');

    res.status(200).json({
      success: true,
      data: feedback
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/feedback/:id
 * @desc    Delete feedback
 * @access  Private
 */
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.params.id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        error: `Feedback not found with id of ${req.params.id}`
      });
    }

    // Check authorization: must own feedback or be admin
    if (feedback.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to delete this feedback entry'
      });
    }

    await Feedback.deleteOne({ _id: req.params.id });

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
