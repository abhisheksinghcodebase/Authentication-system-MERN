const crypto = require('crypto');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../../models/User');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('User Model Unit Tests', () => {
  it('hashes password on save and does not re-hash when password is unchanged', async () => {
    const user = await User.create({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123',
    });

    const savedWithPassword = await User.findById(user._id).select('+password');
    expect(savedWithPassword.password).not.toBe('Password123');
    expect(await savedWithPassword.matchPassword('Password123')).toBe(true);
    expect(await savedWithPassword.matchPassword('WrongPassword')).toBe(false);

    const originalHash = savedWithPassword.password;
    savedWithPassword.bio = 'Updated bio';
    await savedWithPassword.save();

    const afterProfileSave = await User.findById(user._id).select('+password');
    expect(afterProfileSave.password).toBe(originalHash);
  });

  it('generates a SHA-256 hashed reset token with 10-minute expiry', async () => {
    const user = await User.create({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123',
    });

    const before = Date.now();
    const rawToken = user.getResetPasswordToken();
    const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    expect(rawToken).toMatch(/^[a-f0-9]{64}$/);
    expect(user.resetPasswordToken).toBe(expectedHash);
    expect(user.resetPasswordExpire.getTime()).toBeGreaterThanOrEqual(before + 9 * 60 * 1000);
    expect(user.resetPasswordExpire.getTime()).toBeLessThanOrEqual(Date.now() + 11 * 60 * 1000);
  });

  it('enforces email format and bio max length validation', async () => {
    await expect(
      User.create({ name: 'Bad Email', email: 'not-an-email', password: 'Password123' })
    ).rejects.toThrow(/valid email/i);

    await expect(
      User.create({
        name: 'Long Bio',
        email: 'longbio@example.com',
        password: 'Password123',
        bio: 'x'.repeat(251),
      })
    ).rejects.toThrow(/250 characters/i);
  });
});
