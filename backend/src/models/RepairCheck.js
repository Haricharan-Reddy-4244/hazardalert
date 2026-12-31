'use strict';

const mongoose = require('mongoose');

/**
 * Post-Repair Citizen Verification record (Closed-Loop Accountability).
 *
 * Scoped by `resolutionRound` so that if a hazard is auto-reopened and later
 * genuinely repaired (round 2), old "still_broken" checks from round 1 remain
 * in history without falsely reopening the new fix.
 */
const repairCheckSchema = new mongoose.Schema(
  {
    hazard: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hazard',
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    resolutionRound: {
      type: Number,
      required: true,
      min: 1,
      default: 1
    },
    verdict: {
      type: String,
      enum: ['confirmed_fixed', 'still_broken'],
      required: true
    },
    note: {
      type: String,
      trim: true,
      maxlength: 280,
      default: ''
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

// One verification per user per hazard per resolution cycle
repairCheckSchema.index({ hazard: 1, user: 1, resolutionRound: 1 }, { unique: true });

module.exports = mongoose.model('RepairCheck', repairCheckSchema);
