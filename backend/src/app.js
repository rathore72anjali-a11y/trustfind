const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const { optionalAuth } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/error');
const storage = require('./services/storage');

const app = express();
app.set('trust proxy', 1);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(
  cors({
    origin: config.frontendOrigins,
    credentials: true
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(
  rateLimit({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait and try again.' }
  })
);
app.use(optionalAuth);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'trustfind-api',
    storage: storage.storageMode,
    email: config.smtpConfigured ? 'smtp' : 'console',
    ibmCos: config.ibmConfigured,
    ai: config.aiServiceUrl
  });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/claims', require('./routes/claims'));
app.use('/api/recovery', require('./routes/recovery'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/qr', require('./routes/qr'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/organizations', require('./routes/organizations'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/assistant', require('./routes/assistant'));
app.use('/api/watchlist', require('./routes/watchlist'));
app.use('/api/saved-searches', require('./routes/savedSearches'));
app.use('/api/files', require('./routes/files'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
