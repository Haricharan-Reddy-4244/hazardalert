'use strict';

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    hazard: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hazard',
      default: null
    },
    type: {
      type: String,
      enum: ['status_change', 'verification_update', 'proximity_alert'],
      required: true
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400
    },
    isRead: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
