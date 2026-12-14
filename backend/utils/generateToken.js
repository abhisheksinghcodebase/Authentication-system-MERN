const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const RefreshToken = require('../models/RefreshToken');

const REFRESH_COOKIE_NAME = 'refreshToken';
const DEFAULT_ACCESS_EXPIRE = '15m';
const DEFAULT_REFRESH_DAYS = 7;

/**
 * generateToken - Signs a short-lived access JWT with user id as payload.
 * @param {string} id - MongoDB user _id
 * @returns {string} Signed JWT string
 */
const generateToken = (id) => {
  return jwt.sign(
    { id: id.toString(), type: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRE || DEFAULT_ACCESS_EXPIRE }
  );
};

const getRefreshDays = () => {
  const parsed = Number(process.env.REFRESH_TOKEN_EXPIRE_DAYS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_REFRESH_DAYS;
};

const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const generateOpaqueToken = () => crypto.randomBytes(40).toString('hex');

const getRefreshCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAge = getRefreshDays() * 24 * 60 * 60 * 1000;
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: process.env.COOKIE_SAME_SITE || 'lax',
    path: '/api/auth',
    maxAge,
  };
};

const getClearRefreshCookieOptions = () => {
  const { maxAge, ...rest } = getRefreshCookieOptions();
  return rest;
};

/**
 * Creates and persists a new hashed refresh token in MongoDB.
 */
const createRefreshTokenSession = async (userId, existingFamily = null) => {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const family = existingFamily || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + getRefreshDays() * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    user: userId,
    tokenHash,
    family,
    expiresAt,
  });

  return { rawToken, tokenHash, family, expiresAt };
};

const revokeAllUserRefreshTokens = async (userId) => {
  await RefreshToken.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

module.exports = generateToken;
module.exports.generateToken = generateToken;
module.exports.REFRESH_COOKIE_NAME = REFRESH_COOKIE_NAME;
module.exports.hashToken = hashToken;
module.exports.getRefreshCookieOptions = getRefreshCookieOptions;
module.exports.getClearRefreshCookieOptions = getClearRefreshCookieOptions;
module.exports.createRefreshTokenSession = createRefreshTokenSession;
module.exports.revokeAllUserRefreshTokens = revokeAllUserRefreshTokens;
