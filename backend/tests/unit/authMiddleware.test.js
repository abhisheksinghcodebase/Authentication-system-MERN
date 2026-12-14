const jwt = require('jsonwebtoken');
const { protect } = require('../../middleware/auth');
const generateToken = require('../../utils/generateToken');
const User = require('../../models/User');

const createMockRes = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('Auth Middleware & Token Unit Tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generateToken signs an access JWT containing user id and type', () => {
    const token = generateToken('507f1f77bcf86cd799439011');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    expect(decoded.id).toBe('507f1f77bcf86cd799439011');
    expect(decoded.type).toBe('access');
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  it('rejects requests without a Bearer token', async () => {
    const req = { headers: {} };
    const res = createMockRes();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Not authorized — no token provided',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects invalid or expired tokens', async () => {
    const req = { headers: { authorization: 'Bearer invalid.jwt.token' } };
    const res = createMockRes();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects tokens with non-access type', async () => {
    const nonAccessToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011', type: 'refresh' },
      process.env.JWT_SECRET,
      { expiresIn: '5m' }
    );
    const req = { headers: { authorization: `Bearer ${nonAccessToken}` } };
    const res = createMockRes();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Not authorized — invalid token type',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects when user is not found or inactive', async () => {
    const token = generateToken('507f1f77bcf86cd799439011');
    vi.spyOn(User, 'findById').mockResolvedValue(null);

    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('attaches req.user and calls next() for a valid active user token', async () => {
    const fakeUser = { _id: '507f1f77bcf86cd799439011', email: 'test@example.com', isActive: true };
    const token = generateToken(fakeUser._id);
    vi.spyOn(User, 'findById').mockResolvedValue(fakeUser);

    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    const next = vi.fn();

    await protect(req, res, next);

    expect(req.user).toEqual(fakeUser);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
