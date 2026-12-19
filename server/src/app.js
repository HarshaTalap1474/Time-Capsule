const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const capsuleRoutes = require('./routes/capsules');
const { HttpError, errorHandler } = require('./middleware/errors');

const app = express();
app.disable('x-powered-by');
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '16kb' }));
app.use('/api/capsules', capsuleRoutes);

// Serve the built single-screen app in production, while keeping unknown routes 404.
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) app.use(express.static(clientDist));

app.use((req, res, next) => next(new HttpError(404, 'Route not found.')));
app.use(errorHandler);

module.exports = app;
