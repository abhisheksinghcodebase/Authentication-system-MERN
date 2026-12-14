const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Middleware: protect routes — verifies JWT from Authorization header.
 * Attaches the decoded user to req.user.
 */
const protect = async (req, res, next) => {
  let token;

  // 1. Look for token in "Authorization: Bearer <token>" header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized — no token provided',
    });
  }

  try {
    // 2. Verify the token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.type && decoded.type !== 'access') {
      return res.status(401).json({
        success: false,
        message: 'Not authorized — invalid token type',
      });
    }

    // 3. Find the user from the decoded payload id
    const user = await User.findById(decoded.id);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found — token invalid',
      });
    }

    // 4. Attach user to request object
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized — token verification failed',
    });
  }
};

module.exports = { protect };
