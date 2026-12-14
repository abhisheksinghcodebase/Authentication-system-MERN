const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../../app');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Rate Limiting Integration Tests', () => {
  it('returns 429 when login attempts exceed configured limit', async () => {
    const app = createApp({
      rateLimitOverrides: {
        loginMax: 3,
        skip: () => false,
      },
    });

    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nonexistent@example.com',
        password: 'wrong',
      });
      expect(res.status).toBe(401);
    }

    const blockedRes = await request(app).post('/api/auth/login').send({
      email: 'nonexistent@example.com',
      password: 'wrong',
    });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.success).toBe(false);
    expect(blockedRes.body.message).toMatch(/too many login attempts/i);
  });

  it('returns 429 when forgot-password requests exceed configured limit', async () => {
    const app = createApp({
      rateLimitOverrides: {
        resetMax: 2,
        skip: () => false,
      },
    });

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app).post('/api/auth/forgot-password').send({
        email: 'nobody@example.com',
      });
      expect(res.status).toBe(200);
    }

    const blockedRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'nobody@example.com',
    });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.success).toBe(false);
    expect(blockedRes.body.message).toMatch(/too many password reset requests/i);
  });
});
