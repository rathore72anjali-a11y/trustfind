const multer = require('multer');

function notFound(_req, res) {
  res.status(404).json({ error: 'That endpoint does not exist.' });
}

function multerMessage(err) {
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return 'Each file must be 8 MB or smaller.';
    case 'LIMIT_FILE_COUNT':
    case 'LIMIT_UNEXPECTED_FILE':
      return 'Too many files were uploaded for this report.';
    case 'LIMIT_PART_COUNT':
      return 'The upload contained too many parts.';
    default:
      return 'The upload could not be processed.';
  }
}

function errorHandler(err, _req, res, _next) {
  let status = err.status || err.statusCode;

  // Multer rejects oversized or over-count uploads with an error that carries
  // no HTTP status. Without this mapping those failures surfaced as a 500.
  if (!status && err instanceof multer.MulterError) status = 400;

  // A malformed JSON request body is the client's fault, not a server error.
  if (!status && err.type === 'entity.parse.failed') status = 400;

  if (!status && err.type === 'entity.too.large') status = 413;

  status = status || 500;

  if (status >= 500) {
    // Log the real cause server-side but never leak it to the client.
    console.error(err);
  }

  const message =
    status === 500
      ? 'Something went wrong on the server. Please try again.'
      : err instanceof multer.MulterError
        ? multerMessage(err)
        : err.message || 'Request failed.';

  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };