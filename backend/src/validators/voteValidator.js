'use strict';

const { z } = require('zod');
const { VOTE_TYPES } = require('../utils/constants');

const voteSchema = z.object({
  voteType: z.enum(VOTE_TYPES, {
    errorMap: () => ({ message: 'voteType must be either "confirm" or "dispute"' })
  }),
  note: z.string().trim().max(280, 'Note cannot exceed 280 characters').optional().default('')
});

const repairCheckSchema = z.object({
  verdict: z.enum(['confirmed_fixed', 'still_broken'], {
    errorMap: () => ({ message: 'verdict must be either "confirmed_fixed" or "still_broken"' })
  }),
  note: z.string().trim().max(280, 'Note cannot exceed 280 characters').optional().default('')
});

module.exports = { voteSchema, repairCheckSchema };
