'use strict';

const ApiError = require('../utils/ApiError');

/**
 * Role-based authorization middleware. Must run after `protect`.
 */
function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.', null, 'AUTH_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, 'You do not have permission to perform this action.', null, 'FORBIDDEN')
      );
    }
    return next();
  };
}

module.exports = { authorize };
