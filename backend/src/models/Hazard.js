'use strict';

const mongoose = require('mongoose');
const {
  HAZARD_CATEGORIES,
  SEVERITY_LEVELS,
  HAZARD_STATUSES,
  PRIORITY_BANDS
} = require('../utils/constants');

const statusHistorySchema = new mongoose.Schema(
  {
    fromStatus: {
      type: String,
      enum: [...HAZARD_STATUSES, null],
      default: null
    },
    toStatus: {
      type: String,
      enum: HAZARD_STATUSES,
      required: true
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    changedByName: {
      type: String,
      trim: true,
      default: 'System'
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 400,
      default: ''
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const hazardSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Hazard title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters']
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1500, 'Description cannot exceed 1500 characters']
    },
    category: {
      type: String,
      enum: {
        values: HAZARD_CATEGORIES,
        message: 'Invalid hazard category'
      },
      required: [true, 'Category is required']
    },
    severity: {
      type: String,
      enum: {
        values: SEVERITY_LEVELS,
        message: 'Invalid severity level'
      },
      required: [true, 'Severity is required']
    },
    status: {
      type: String,
      enum: HAZARD_STATUSES,
      default: 'reported'
    },
    // GeoJSON Point — MongoDB requires [longitude, latitude] ordering
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(coords) {
            return (
              Array.isArray(coords) &&
              coords.length === 2 &&
              coords.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90
            );
          },
          message: 'Coordinates must be [longitude, latitude] within valid bounds'
        }
      }
    },
    address: {
      type: String,
      trim: true,
      maxlength: 250,
      default: ''
    },
    imageUrl: {
      type: String,
      trim: true,
      default: null
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    confirmCount: {
      type: Number,
      default: 0,
      min: 0
    },
    disputeCount: {
      type: Number,
      default: 0,
      min: 0
    },
    priorityScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    priorityBand: {
      type: String,
      enum: PRIORITY_BANDS,
      default: 'Low'
    },
    priorityBreakdown: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: []
    },
    resolvedAt: {
      type: Date,
      default: null
    },
    resolutionRound: {
      type: Number,
      default: 0,
      min: 0
    },
    repairConfirmedCount: {
      type: Number,
      default: 0,
      min: 0
    },
    repairBrokenCount: {
      type: Number,
      default: 0,
      min: 0
    },
    reopenCount: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.location && Array.isArray(ret.location.coordinates)) {
          ret.longitude = ret.location.coordinates[0];
          ret.latitude = ret.location.coordinates[1];
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

// Geospatial index for nearby & duplicate-detection queries
hazardSchema.index({ location: '2dsphere' });
// Fast filtering/sorting for citizen feed & admin priority queue (status-filtered & unfiltered)
hazardSchema.index({ priorityScore: -1, createdAt: -1 });
hazardSchema.index({ status: 1, priorityScore: -1, createdAt: -1 });
hazardSchema.index({ category: 1, createdAt: -1 });
hazardSchema.index({ reportedBy: 1, createdAt: -1 });
hazardSchema.index({ title: 'text', description: 'text', address: 'text' });

module.exports = mongoose.model('Hazard', hazardSchema);
