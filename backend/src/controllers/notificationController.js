'use strict';

const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const listNotifications = asyncHandler(async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ user: req.user._id, isRead: false })
  ]);

  res.json({
    success: true,
    unreadCount,
    notifications: notifications.map((n) => n.toJSON())
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, 'Notification not found.', null, 'NOT_FOUND');
  }

  res.json({
    success: true,
    notification: notification.toJSON()
  });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  res.json({
    success: true,
    message: 'All notifications marked as read.'
  });
});

module.exports = { listNotifications, markAsRead, markAllAsRead };
