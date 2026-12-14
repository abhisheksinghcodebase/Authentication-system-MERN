require('dotenv').config();
const connectDB = require('./config/db');
const createApp = require('./app');

// ── Connect to MongoDB ────────────────────────────────────────────────────────
connectDB();

const app = createApp();

// ── Start Server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 API base: http://localhost:${PORT}/api`);
});

module.exports = { app, server };
