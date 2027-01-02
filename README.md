# 🔐 AuthSystem — Full-Stack Login & Account Management

A full-stack authentication system built with:
- **Backend**: Node.js + Express + MongoDB (Mongoose)
- **Frontend**: React 19 + React Router v7 + Axios
- **Auth**: Short-lived in-memory Access JWT + rotating HTTP-only Refresh Token cookies
- **Security**: Rate limiting on auth/account endpoints, SHA-256 hashed reset & refresh tokens, no reset-link leakage in API responses
- **Email**: Nodemailer (for forgot password flow)
- **Testing & CI**: Vitest + Supertest + `mongodb-memory-server` (backend), React Testing Library (frontend), GitHub Actions CI

---

## 📁 Project Structure

```
Authentication-system-MERN/
├── .github/workflows/ci.yml   # GitHub Actions CI (backend + frontend tests & build)
├── backend/
│   ├── config/
│   │   └── db.js              # MongoDB connection
│   ├── controllers/
│   │   └── authController.js  # Auth, refresh rotation, profile & reset handlers
│   ├── middleware/
│   │   ├── auth.js            # JWT protect middleware
│   │   ├── asyncHandler.js    # Async error wrapper
│   │   └── rateLimiter.js     # express-rate-limit factories
│   ├── models/
│   │   ├── User.js            # Mongoose schema + pre-save hooks
│   │   └── RefreshToken.js    # Hashed refresh token store + family tracking
│   ├── routes/
│   │   └── authRoutes.js      # Route → Rate limiter → Controller mapping
│   ├── tests/
│   │   ├── unit/              # Model & middleware unit tests
│   │   └── integration/       # Supertest + mongodb-memory-server API & rate-limit tests
│   ├── utils/
│   │   ├── generateToken.js   # Short-lived access JWT + refresh cookie helpers
│   │   └── sendEmail.js       # Nodemailer wrapper
│   ├── app.js                 # Express app factory (used by server.js & tests)
│   ├── vitest.config.js       # Vitest configuration
│   └── server.js              # HTTP server entry point
│
└── frontend/
    ├── public/index.html
    └── src/
        ├── __tests__/            # Frontend route guard, AuthContext & DocsPage tests
        ├── api/authApi.js        # Axios instance (in-memory token + auto-refresh)
        ├── context/AuthContext.js # Session restore via HTTP-only refresh cookie
        ├── components/Navbar.js
        ├── pages/
        │   ├── LoginPage.js
        │   ├── RegisterPage.js
        │   ├── DashboardPage.js   # Profile + Edit + Password + Danger Zone
        │   ├── ForgotPasswordPage.js
        │   ├── ResetPasswordPage.js
        │   └── DocsPage.js        # Plain-language User Guide (/docs)
        ├── App.js                 # Router + Private/Public route guards
        └── index.css              # Design system
```

---

## 🚀 Quick Start

### 1. Start MongoDB
Make sure MongoDB is running locally:
```bash
mongod
```

### 2. Configure Backend Credentials
Copy `backend/.env.example` to `backend/.env` and edit as needed:
```env
PORT=5000
NODE_ENV=development
TRUST_PROXY=false
MONGO_URI=mongodb://localhost:27017/loginsystem
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_ACCESS_EXPIRE=15m
REFRESH_TOKEN_EXPIRE_DAYS=7
COOKIE_SAME_SITE=lax
DISABLE_RATE_LIMIT=false
RATE_LIMIT_LOGIN_MAX=10
RATE_LIMIT_REGISTER_MAX=10
RATE_LIMIT_RESET_MAX=5
RATE_LIMIT_REFRESH_MAX=30
RATE_LIMIT_ACCOUNT_MAX=10
CLIENT_URL=http://localhost:3000

# Email (for forgot password)
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_gmail_app_password

# Google OAuth 2.0
GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
```

> **Google OAuth Setup**:
> In Google Cloud Console -> Credentials, make sure **Authorized JavaScript origins** includes:
> - `http://localhost:3000`
> - `http://localhost:5000`

### 3. Start the Backend
```bash
cd backend
npm run dev    # uses nodemon for hot-reload
```
Server starts at **http://localhost:5000**

### 4. Start the Frontend
```bash
cd frontend
npm start      # uses react-scripts
```
App opens at **http://localhost:3000** (and the plain-language User Guide is available at **http://localhost:3000/docs**)

---

## 🧪 Running Automated Tests

From the repository root:
```bash
npm run test:api       # Backend unit + integration tests (Vitest + Supertest + mongodb-memory-server)
npm run test:frontend  # Frontend tests (React Testing Library)
npm test               # Run both backend and frontend suites
npm run build          # Build frontend production bundle
```

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, testing, branch naming, and pull request expectations. The project is available under the [ISC License](LICENSE).

## 🌐 Split Frontend and Backend Deployment

Deploy the frontend and backend as separate services, then configure their public URLs explicitly.

### Backend

Set these environment variables on the backend service:

| Variable | Purpose | Example |
|----------|---------|---------|
| `NODE_ENV` | Use `production` outside local development | `production` |
| `MONGO_URI` | MongoDB connection string | `mongodb+srv://...` |
| `JWT_SECRET` | Secret used to sign access and reset tokens | A long random value |
| `CLIENT_URL` | Exact public frontend origin; must not include a trailing slash | `https://app.example.com` |
| `COOKIE_SAME_SITE` | Cross-site cookie mode | `none` for a frontend/backend on different sites |
| `TRUST_PROXY` | Set to `true` behind exactly one trusted reverse proxy | `true` |
| `DISABLE_RATE_LIMIT` | Disables auth/account rate limiting when `true` | `false` |
| `RATE_LIMIT_LOGIN_MAX` | Login attempts allowed per window | `10` |
| `RATE_LIMIT_REGISTER_MAX` | Registrations allowed per window | `10` |
| `RATE_LIMIT_RESET_MAX` | Password reset requests allowed per window | `5` |
| `RATE_LIMIT_REFRESH_MAX` | Refresh requests allowed per window | `30` |
| `RATE_LIMIT_ACCOUNT_MAX` | Account operations allowed per window | `10` |

When `COOKIE_SAME_SITE=none`, set `NODE_ENV=production` so the refresh cookie is marked `Secure`. Never use `Secure=false` cookie mode over production HTTPS. If the frontend and backend share a registrable domain, `lax` is usually sufficient and avoids unnecessary third-party-cookie requirements.

Set `TRUST_PROXY=true` only when the platform terminates the client connection through a trusted reverse proxy. This lets Express honor the proxy client address and prevents all users behind an untrusted proxy from sharing the same rate-limit bucket.

### Frontend

Set the frontend API origin and Google OAuth client ID at build time:

```env
REACT_APP_API_URL=https://api.example.com/api
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```

In Google Cloud Console, add the production frontend URL as an authorized JavaScript origin. Add the frontend URL to `CLIENT_URL` and configure HTTPS cookies and CORS consistently.

---

## 🔌 API Endpoints

| Method | Route | Auth | Rate Limited | Description |
|--------|-------|------|--------------|-------------|
| POST | `/api/auth/register` | Public | Yes | Create account & set refresh cookie |
| POST | `/api/auth/login` | Public | Yes | Login, returns short-lived access JWT & sets refresh cookie |
| POST | `/api/auth/refresh` | Cookie | Yes | Rotate refresh cookie & issue new access JWT |
| POST | `/api/auth/logout` | Cookie | No | Revoke refresh token & clear cookie |
| POST | `/api/auth/google` | Public | Yes | Google OAuth login/auto-registration (verified emails only) |
| GET | `/api/auth/google-client-id` | Public | No | Get configured Google Client ID |
| GET | `/api/auth/me` | 🔒 JWT | No | Get own profile |
| PUT | `/api/auth/update-profile` | 🔒 JWT | No | Edit name/phone/bio/avatar |
| PUT | `/api/auth/change-password` | 🔒 JWT | Yes | Change password & revoke older refresh tokens |
| POST | `/api/auth/forgot-password` | Public | Yes | Email reset link (generic response only) |
| POST | `/api/auth/reset-password/:token` | Public | Yes | Set new password & revoke older refresh tokens |
| DELETE | `/api/auth/delete-account` | 🔒 JWT | Yes | Delete account & clear sessions |

---

## 🧠 Key Security & Auth Concepts

### In-Memory Access JWT + Rotating HTTP-Only Refresh Cookie
```
1. User logs in → server verifies credentials
2. Server returns a short-lived access JWT (15m) + sets an HttpOnly refreshToken cookie
3. React stores the access JWT strictly in memory (never localStorage)
4. On page refresh or 401, Axios calls POST /api/auth/refresh with the HttpOnly cookie
5. Server validates the hashed refresh token, rotates it (same token family), and revokes the whole family if reuse is detected
```

### Password Reset Privacy
```
1. User submits email → server generates 32-byte token, stores SHA-256 hash (10m expiry)
2. Reset link is sent only via email (never returned in API JSON or logged)
3. API always returns the same generic confirmation message
```
