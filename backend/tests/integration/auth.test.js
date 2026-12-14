const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const sendEmail = require('../../utils/sendEmail');
const createApp = require('../../app');
const User = require('../../models/User');
const RefreshToken = require('../../models/RefreshToken');

let mongoServer;
let app;
let sendEmailSpy;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp({
    rateLimitOverrides: {
      loginMax: 100,
      registerMax: 100,
      resetMax: 100,
      refreshMax: 100,
      accountMax: 100,
    },
  });
});

beforeEach(() => {
  sendEmailSpy = vi.spyOn(sendEmail, 'sendEmail').mockResolvedValue({ messageId: 'mock-id' });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await RefreshToken.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Auth API Integration Tests', () => {
  it('GET /api/health returns running status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Server is running');
  });

  it('registers a user, sets HTTP-only refresh cookie, and prevents duplicate emails', async () => {
    const agent = request.agent(app);

    const res = await agent.post('/api/auth/register').send({
      name: 'Jane Doe',
      email: 'Jane@Example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('jane@example.com');

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies.some((c) => c.startsWith('refreshToken=') && c.includes('HttpOnly'))).toBe(true);

    const dupRes = await agent.post('/api/auth/register').send({
      name: 'Jane Two',
      email: 'jane@example.com',
      password: 'Password123',
    });
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.success).toBe(false);
  });

  it('rotates refresh tokens on /refresh and revokes token family on reuse', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/auth/register').send({
      name: 'Rotator',
      email: 'rotator@example.com',
      password: 'Password123',
    });
    const firstCookie = regRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));

    // First refresh succeeds and issues a new cookie
    const refresh1 = await agent.post('/api/auth/refresh');
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.success).toBe(true);
    expect(refresh1.body.token).toBeTruthy();
    const secondCookie = refresh1.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));
    expect(secondCookie).toBeDefined();
    expect(secondCookie).not.toBe(firstCookie);

    // Reusing the already-rotated first cookie triggers reuse detection
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [firstCookie]);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.message).toMatch(/reuse detected/i);

    // Entire family is now revoked, so even the second cookie must fail
    const afterRevokeRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [secondCookie]);
    expect(afterRevokeRes.status).toBe(401);
  });

  it('logs out, revokes refresh token, and clears cookie', async () => {
    const agent = request.agent(app);

    await agent.post('/api/auth/register').send({
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'Password123',
    });

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    const refreshAfterLogout = await agent.post('/api/auth/refresh');
    expect(refreshAfterLogout.status).toBe(401);
  });

  it('handles profile get/update, password change, and account deletion', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/auth/register').send({
      name: 'Profile User',
      email: 'profile@example.com',
      password: 'Password123',
    });
    const accessToken = regRes.body.token;

    // Get profile
    const meRes = await agent
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('profile@example.com');

    // Update profile
    const updateRes = await agent
      .put('/api/auth/update-profile')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ phone: '+1 555-0100', bio: 'Testing profile updates' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.bio).toBe('Testing profile updates');

    // Change password with wrong current password fails
    const badChangeRes = await agent
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'WrongPassword', newPassword: 'NewPassword456' });
    expect(badChangeRes.status).toBe(400);

    // Change password succeeds
    const goodChangeRes = await agent
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword456' });
    expect(goodChangeRes.status).toBe(200);
    expect(goodChangeRes.body.token).toBeTruthy();

    // Login with new password
    const newLoginRes = await agent.post('/api/auth/login').send({
      email: 'profile@example.com',
      password: 'NewPassword456',
    });
    expect(newLoginRes.status).toBe(200);

    // Delete account
    const deleteRes = await agent
      .delete('/api/auth/delete-account')
      .set('Authorization', `Bearer ${newLoginRes.body.token}`);
    expect(deleteRes.status).toBe(200);
    expect(await User.findOne({ email: 'profile@example.com' })).toBeNull();
    expect(await RefreshToken.countDocuments()).toBe(0);
  });

  it('does not return previewUrl on forgot-password and completes full reset flow', async () => {
    const agent = request.agent(app);

    await agent.post('/api/auth/register').send({
      name: 'Reset User',
      email: 'reset@example.com',
      password: 'OldPassword123',
    });

    // Non-existent email returns generic response without previewUrl
    const unknownRes = await agent
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(unknownRes.status).toBe(200);
    expect(unknownRes.body).toEqual({
      success: true,
      message: 'If that email exists, a reset link has been sent',
    });
    expect(unknownRes.body.previewUrl).toBeUndefined();
    expect(sendEmailSpy).not.toHaveBeenCalled();

    // Existing email returns identical generic response without previewUrl
    const forgotRes = await agent
      .post('/api/auth/forgot-password')
      .send({ email: 'reset@example.com' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body).toEqual({
      success: true,
      message: 'If that email exists, a reset link has been sent',
    });
    expect(forgotRes.body.previewUrl).toBeUndefined();
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);

    const emailHtml = sendEmailSpy.mock.calls[0][0].html;
    const match = emailHtml.match(/\/reset-password\/([a-f0-9]+)/);
    expect(match).not.toBeNull();
    const rawResetToken = match[1];

    // Reset password using emailed token
    const resetRes = await agent
      .post(`/api/auth/reset-password/${rawResetToken}`)
      .send({ password: 'BrandNewPassword789' });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);
    expect(resetRes.body.token).toBeTruthy();

    // Token cannot be reused
    const reuseTokenRes = await agent
      .post(`/api/auth/reset-password/${rawResetToken}`)
      .send({ password: 'AnotherPassword999' });
    expect(reuseTokenRes.status).toBe(400);

    // Login succeeds with new password
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'reset@example.com',
      password: 'BrandNewPassword789',
    });
    expect(loginRes.status).toBe(200);
  });
});
