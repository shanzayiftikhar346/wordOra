// Used when no route matches the address
export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Catches every error and always answers with JSON
// (Express needs all four parameters here, even though "next" is unused)
export function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Something went wrong.';

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request body is not valid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'The request is too large.';
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 400;
    const first = Object.values(err.errors)[0];
    message = (first && first.message) || 'Some of the data is not valid.';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Some of the data is not valid.';
  } else if (err.code === 11000) {
    status = 409;
    message = 'That value is already in use.';
  }

  // Never show internal details for server errors
  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong on the server.';
  }

  res.status(status).json({ message });
}
