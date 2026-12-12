const AppError = require('../utils/AppError');

const notFound = (req, res, next) => next(new AppError(404, `Route not found: ${req.method} ${req.path}`));

// All errors end here, so the client always gets JSON and never a stack trace.
// Express recognises an error handler by its four parameters.
function errorHandler(err, req, res, next) {
  let status = 500;
  let message = 'Something went wrong on the server. Please try again.';
  if (err instanceof AppError) {
    ({ status, message } = err);
  } else if (err.type === 'entity.parse.failed') {
    [status, message] = [400, 'The request body is not valid JSON'];
  } else if (err.type === 'entity.too.large') {
    [status, message] = [413, 'The request body is too large'];
  } else if (err instanceof URIError) {
    [status, message] = [400, 'The address is not valid'];
  } else if (/UNIQUE constraint failed/.test(err.message)) {
    [status, message] = [409, 'This record already exists'];
  } else {
    console.error(err);
  }
  res.status(status).json({ success: false, message });
}

module.exports = { notFound, errorHandler };
