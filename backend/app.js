const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const createAuthRoutes = require('./routes/authRoutes');

const createApp = (options = {}) => {
  const app = express();

  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  // ── Global Middleware ───────────────────────────────────────────────────────
  app.use(cookieParser());

  app.use(
    cors({
      origin: (origin, callback) => {
        const allowed = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
        // Allow requests with no origin (e.g., curl, Postman, server-to-server)
        if (!origin) return callback(null, true);
        const cleanOrigin = origin.replace(/\/+$/, '');
        if (cleanOrigin === allowed) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // ── API Routes ──────────────────────────────────────────────────────────────
  app.use('/api/auth', createAuthRoutes(options.rateLimitOverrides));

  // ── Health Check ────────────────────────────────────────────────────────────
  app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'Server is running', timestamp: new Date() });
  });

  // ── 404 Handler ─────────────────────────────────────────────────────────────
  app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
  });

  // ── Global Error Handler ────────────────────────────────────────────────────
  app.use((err, req, res, next) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Error:', err.message);
    }

    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }

    if (err.code === 11000) {
      const field = Object.keys(err.keyValue)[0];
      return res.status(400).json({ success: false, message: `${field} already in use` });
    }

    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }

    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired' });
    }

    res.status(err.status || 500).json({
      success: false,
      message: err.message || 'Internal server error',
    });
  });

  return app;
};

module.exports = createApp;
module.exports.createApp = createApp;
