'use strict';

const mongoose = require('mongoose');
const { VOTE_TYPES } = require('../utils/constants');

const voteSchema = new mongoose.Schema(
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
    voteType: {
      type: String,
      enum: VOTE_TYPES,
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

// Database-level guarantee: one vote per user per hazard (prevents race conditions too)
voteSchema.index({ hazard: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('Vote', voteSchema);
