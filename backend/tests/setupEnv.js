process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_jest_only';
process.env.JWT_ACCESS_EXPIRE = '15m';
process.env.REFRESH_TOKEN_EXPIRE_DAYS = '7';
process.env.CLIENT_URL = 'http://localhost:3000';
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
