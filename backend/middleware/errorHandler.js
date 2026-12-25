function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, _req, res, _next) {
  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate resource conflict.' });
  }
  if (err && err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ error: details.join(', ') || 'Validation failed.' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }

  const status = err.status || err.statusCode || 500;
  const message = status >= 500 ? 'Internal server error.' : err.message || 'Request failed.';
  if (status >= 500) {
    console.error('[ErrorHandler]', err);
  }
  return res.status(status).json({ error: message });
}

module.exports = { notFoundHandler, errorHandler };
