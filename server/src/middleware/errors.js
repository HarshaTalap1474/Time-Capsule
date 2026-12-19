class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = error.message;
  let fields = error.fields;

  if (error.name === 'ValidationError') {
    status = 400;
    message = 'Please check the highlighted fields.';
    fields = Object.fromEntries(
      Object.entries(error.errors).map(([key, value]) => [key, value.message]),
    );
  } else if (error.name === 'CastError') {
    status = 404;
    message = 'Capsule not found.';
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body must be valid JSON.';
  } else if (error.type === 'entity.too.large') {
    status = 400;
    message = 'Request body is too large.';
  }

  if (status >= 500) {
    console.error(error);
    message = 'Something went wrong. Please try again.';
  }
  res.status(status).json({ error: { message, ...(fields && { fields }) } });
}

module.exports = { HttpError, errorHandler };
