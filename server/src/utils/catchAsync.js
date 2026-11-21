// Wraps an async route so that any error goes to the error handler
// instead of leaving the request hanging.
export const catchAsync = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
