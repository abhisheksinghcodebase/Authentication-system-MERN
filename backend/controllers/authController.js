const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const {
  generateToken,
  REFRESH_COOKIE_NAME,
  hashToken,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
  createRefreshTokenSession,
  revokeAllUserRefreshTokens,
} = require('../utils/generateToken');
const sendEmail = require('../utils/sendEmail');

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  bio: user.bio || '',
  avatar: user.avatar || '',
  authProvider: user.authProvider || 'local',
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const issueSession = async (res, user, existingFamily = null) => {
  const accessToken = generateToken(user._id);
  const { rawToken } = await createRefreshTokenSession(user._id, existingFamily);
  res.cookie(REFRESH_COOKIE_NAME, rawToken, getRefreshCookieOptions());
  return accessToken;
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
// ─────────────────────────────────────────────────────────────────────────────
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email and password' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const user = await User.create({ name, email: normalizedEmail, password });
    const token = await issueSession(res, user);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   POST /api/auth/login
// @desc    Authenticate user & return short-lived access token + refresh cookie
// @access  Public
// ─────────────────────────────────────────────────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !user.password) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = await issueSession(res, user);

    res.json({
      success: true,
      message: 'Logged in successfully',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   POST /api/auth/refresh
// @desc    Rotate HTTP-only refresh token cookie and issue a fresh access token
// @access  Public (via HTTP-only cookie)
// ─────────────────────────────────────────────────────────────────────────────
const refreshAccessToken = async (req, res) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawToken) {
      return res.status(401).json({ success: false, message: 'Refresh token missing' });
    }

    const tokenHash = hashToken(rawToken);
    const storedToken = await RefreshToken.findOne({ tokenHash });

    if (!storedToken) {
      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }

    // Reuse detection: if a previously rotated/revoked token is presented again,
    // revoke the entire token family immediately.
    if (storedToken.revokedAt) {
      await RefreshToken.updateMany(
        { family: storedToken.family, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
      return res.status(401).json({
        success: false,
        message: 'Refresh token reuse detected. Please log in again.',
      });
    }

    if (storedToken.expiresAt <= new Date()) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
      return res.status(401).json({
        success: false,
        message: 'Refresh token expired. Please log in again.',
      });
    }

    const user = await User.findById(storedToken.user);
    if (!user || !user.isActive) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }

    const accessToken = generateToken(user._id);
    const newSession = await createRefreshTokenSession(user._id, storedToken.family);

    storedToken.revokedAt = new Date();
    storedToken.replacedByTokenHash = newSession.tokenHash;
    await storedToken.save();

    res.cookie(REFRESH_COOKIE_NAME, newSession.rawToken, getRefreshCookieOptions());

    res.json({
      success: true,
      token: accessToken,
      user: formatUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   POST /api/auth/logout
// @desc    Revoke refresh token and clear HTTP-only cookie
// @access  Public
// ─────────────────────────────────────────────────────────────────────────────
const logout = async (req, res) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (rawToken) {
      await RefreshToken.findOneAndUpdate(
        { tokenHash: hashToken(rawToken), revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   GET /api/auth/me
// @desc    Get current logged-in user's profile
// @access  Private (requires JWT)
// ─────────────────────────────────────────────────────────────────────────────
const getMe = async (req, res) => {
  try {
    res.json({
      success: true,
      user: formatUser(req.user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   PUT /api/auth/update-profile
// @desc    Update name, phone, bio, avatar
// @access  Private
// ─────────────────────────────────────────────────────────────────────────────
const updateProfile = async (req, res) => {
  try {
    const { name, phone, bio, avatar } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (bio !== undefined) updates.bio = bio;
    if (avatar !== undefined) updates.avatar = avatar;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );

    res.json({
      success: true,
      message: 'Profile updated',
      user: formatUser(user),
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   PUT /api/auth/change-password
// @desc    Change password (requires current password) & rotate sessions
// @access  Private
// ─────────────────────────────────────────────────────────────────────────────
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide current and new password' });
    }

    const user = await User.findById(req.user._id).select('+password');

    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: 'Google-authenticated accounts do not have a local password to change',
      });
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }

    user.password = newPassword;
    await user.save();

    await revokeAllUserRefreshTokens(user._id);
    const token = await issueSession(res, user);

    res.json({ success: true, message: 'Password changed successfully', token });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   POST /api/auth/forgot-password
// @desc    Generate reset token & email it to user (generic response only)
// @access  Public
// ─────────────────────────────────────────────────────────────────────────────
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide your email' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Generic message even if email not found (security best practice)
    if (!user) {
      return res.json({
        success: true,
        message: 'If that email exists, a reset link has been sent',
      });
    }

    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const resetUrl = `${clientUrl}/reset-password/${resetToken}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #333;">Password Reset Request</h2>
        <p>You requested a password reset for your account.</p>
        <p>Click the button below to reset your password. This link expires in <strong>10 minutes</strong>.</p>
        <a href="${resetUrl}"
           style="display:inline-block; padding:12px 24px; background:#4f46e5; color:#fff;
                  text-decoration:none; border-radius:6px; margin: 16px 0;">
          Reset Password
        </a>
        <p style="color: #666; font-size: 14px;">
          If you didn't request this, you can safely ignore this email.
        </p>
        <p style="color: #999; font-size: 12px;">
          Link expires: ${new Date(Date.now() + 10 * 60 * 1000).toUTCString()}
        </p>
      </div>
    `;

    try {
      await sendEmail.sendEmail({ to: user.email, subject: 'Password Reset Request', html });
      res.json({
        success: true,
        message: 'If that email exists, a reset link has been sent',
      });
    } catch (emailError) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      res.status(500).json({ success: false, message: 'Email could not be sent' });
    }
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   POST /api/auth/reset-password/:token
// @desc    Validate token & set new password
// @access  Public
// ─────────────────────────────────────────────────────────────────────────────
const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ success: false, message: 'Please provide a new password' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    // Hash the incoming token to compare with stored hash
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset token is invalid or has expired' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    await revokeAllUserRefreshTokens(user._id);
    const accessToken = await issueSession(res, user);

    res.json({
      success: true,
      message: 'Password reset successful. You can now log in.',
      token: accessToken,
      user: formatUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   DELETE /api/auth/delete-account
// @desc    Permanently delete user account & clear sessions
// @access  Private
// ─────────────────────────────────────────────────────────────────────────────
const deleteAccount = async (req, res) => {
  try {
    await RefreshToken.deleteMany({ user: req.user._id });
    await User.findByIdAndDelete(req.user._id);
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    res.json({ success: true, message: 'Account deleted permanently' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   GET /api/auth/google-client-id
// @desc    Get configured Google Client ID for frontend
// @access  Public
// ─────────────────────────────────────────────────────────────────────────────
const getGoogleClientId = async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.Client_ID || '';
  res.json({ success: true, clientId });
};

// ─────────────────────────────────────────────────────────────────────────────
// @route   POST /api/auth/google
// @desc    Verify Google ID token & sign in or register user
// @access  Public
// ─────────────────────────────────────────────────────────────────────────────
const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({ success: false, message: 'Google credential token is required' });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.Client_ID;
    if (!clientId) {
      return res.status(500).json({ success: false, message: 'Google Client ID not configured on server' });
    }

    const client = new OAuth2Client(clientId);

    // Verify token with Google public certs
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      return res.status(400).json({ success: false, message: 'Invalid Google token payload' });
    }

    if (payload.email_verified !== true) {
      return res.status(400).json({ success: false, message: 'Google email address must be verified' });
    }

    const { sub: googleId, email, name, picture } = payload;

    // Find existing user by googleId OR email
    let user = await User.findOne({
      $or: [{ googleId }, { email: email.toLowerCase() }],
    });

    if (user) {
      let needsSave = false;
      if (!user.googleId) {
        user.googleId = googleId;
        user.authProvider = 'google';
        needsSave = true;
      }
      if (!user.avatar && picture) {
        user.avatar = picture;
        needsSave = true;
      }
      if (needsSave) {
        await user.save();
      }
    } else {
      user = await User.create({
        name: name || email.split('@')[0],
        email: email.toLowerCase(),
        googleId,
        avatar: picture || '',
        authProvider: 'google',
      });
    }

    const token = await issueSession(res, user);

    res.json({
      success: true,
      message: 'Logged in successfully with Google',
      token,
      user: formatUser(user),
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: 'Google authentication failed: ' + (err.message || 'Invalid token'),
    });
  }
};

module.exports = {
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
};
