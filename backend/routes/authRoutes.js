const express = require('express');
const {
  register,
  login,
  refreshAccessToken,
  logout,
  googleLogin,
  getGoogleClientId,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  deleteAccount,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { createAuthLimiters } = require('../middleware/rateLimiter');

const createAuthRoutes = (limiterOverrides = {}) => {
  const router = express.Router();
  const {
    loginLimiter,
    registerLimiter,
    passwordResetLimiter,
    refreshLimiter,
    accountActionLimiter,
  } = createAuthLimiters(limiterOverrides);

  // ── Public Routes ───────────────────────────────────────────────────────────
  router.post('/register', registerLimiter, register);
  router.post('/login', loginLimiter, login);
  router.post('/refresh', refreshLimiter, refreshAccessToken);
  router.post('/logout', logout);
  router.post('/google', loginLimiter, googleLogin);
  router.get('/google-client-id', getGoogleClientId);
  router.post('/forgot-password', passwordResetLimiter, forgotPassword);
  router.post('/reset-password/:token', passwordResetLimiter, resetPassword);

  // ── Private Routes (JWT required) ──────────────────────────────────────────
  router.get('/me', protect, getMe);
  router.put('/update-profile', protect, updateProfile);
  router.put('/change-password', protect, accountActionLimiter, changePassword);
  router.delete('/delete-account', protect, accountActionLimiter, deleteAccount);

  return router;
};

module.exports = createAuthRoutes;
module.exports.createAuthRoutes = createAuthRoutes;
