# Authentication System MERN

A secure, full-stack MERN authentication and account-management application built with React, Express, MongoDB, JWT, and Google OAuth 2.0.

[![CI](https://github.com/abhisheksinghcodebase/Authentication-system-MERN/actions/workflows/ci.yml/badge.svg)](https://github.com/abhisheksinghcodebase/Authentication-system-MERN/actions/workflows/ci.yml)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](LICENSE)

## Overview

The application provides user registration and login, in-memory access tokens, rotating HTTP-only refresh cookies, Google sign-in, profile management, password changes, password-reset emails, account deletion, route protection, and rate limiting.

## Features

- Register and log in with email and password
- Google OAuth 2.0 sign-in and automatic account creation
- Short-lived JWT access tokens stored only in frontend memory
- Rotating HTTP-only refresh-token cookies with token-family reuse detection
- Password hashing with bcrypt and password-reset tokens hashed with SHA-256
- Protected frontend routes and backend JWT middleware
- Update profile, phone, bio, and avatar fields
- Change password and revoke existing refresh-token sessions
- Forgot-password flow with privacy-safe generic responses
- Delete account and associated refresh-token sessions
- Express rate limiting for login, registration, resets, refreshes, and account actions
- CORS restricted to the configured frontend origin
- Light and dark themes
- Public user guide at `/docs`
- Backend and frontend automated test suites

## Tech Stack

| Area | Technology |
|------|------------|
| Frontend | React 19, React Router 7, Axios, React Scripts |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose 9 |
| Authentication | JSON Web Tokens, bcryptjs, Google OAuth |
| Email | Nodemailer |
| Testing | Vitest, Supertest, mongodb-memory-server, React Testing Library |
| CI | GitHub Actions |

## Project Structure

```text
Authentication-system-MERN/
├── backend/
│   ├── config/db.js             # MongoDB connection
│   ├── controllers/             # Authentication and account handlers
│   ├── middleware/              # JWT, async, and rate-limit middleware
│   ├── models/                  # User and refresh-token models
│   ├── routes/authRoutes.js     # Auth API routes
│   ├── tests/                   # Unit and integration tests
│   ├── utils/                   # JWT and email helpers
│   ├── app.js                   # Express application
│   └── server.js                # Server entry point
├── frontend/
│   ├── public/                  # Static public files
│   └── src/
│       ├── api/                 # Axios client and API functions
│       ├── components/          # Reusable UI components
│       ├── context/             # Authentication and theme context
│       ├── pages/               # Login, register, dashboard, reset, and docs pages
│       └── App.js               # Routes and route guards
├── .github/workflows/ci.yml     # Backend and frontend CI
├── package.json                 # Root convenience scripts
└── LICENSE                      # ISC License
```

## Prerequisites

- Node.js 22 or later
- npm
- A local or hosted MongoDB instance
- A Google OAuth 2.0 Web client ID for Google sign-in
- A Gmail app password or another SMTP-compatible email account for password-reset emails

## Environment Variables

Both environment files are required only in the locations described below:

- `backend/.env` is required for backend configuration and is not committed.
- `frontend/.env` is optional for local overrides and is not committed.
- `backend/.env.example` and `frontend/.env.example` are committed templates.

Copy the templates before starting the application:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### Backend Variables

| Variable | Required | Default / Example | Purpose |
|----------|----------|-------------------|---------|
| `PORT` | No | `5000` | Express HTTP port |
| `NODE_ENV` | No | `development` | Runtime environment |
| `TRUST_PROXY` | No | `false` | Set to `true` only behind one trusted reverse proxy |
| `MONGO_URI` | Yes | `mongodb://localhost:27017/loginsystem` | MongoDB connection string |
| `JWT_SECRET` | Yes | - | Secret used to sign access and password-reset tokens |
| `JWT_ACCESS_EXPIRE` | No | `15m` | Access-token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `7` | Refresh-token lifetime in days |
| `COOKIE_SAME_SITE` | No | `lax` | Refresh-cookie SameSite mode: `lax` or `none` |
| `DISABLE_RATE_LIMIT` | No | `false` | Set to `true` only to disable rate limiting |
| `RATE_LIMIT_LOGIN_MAX` | No | `10` | Login attempts per window |
| `RATE_LIMIT_REGISTER_MAX` | No | `10` | Registrations per window |
| `RATE_LIMIT_RESET_MAX` | No | `5` | Password-reset requests per window |
| `RATE_LIMIT_REFRESH_MAX` | No | `30` | Refresh requests per window |
| `RATE_LIMIT_ACCOUNT_MAX` | No | `10` | Password/account actions per window |
| `EMAIL_SERVICE` | No | `gmail` | Nodemailer service name |
| `EMAIL_USER` | For real email | - | SMTP service username |
| `EMAIL_PASS` | For real email | - | SMTP password or app password |
| `CLIENT_URL` | Yes | `http://localhost:3000` | Exact frontend origin, with no trailing slash |
| `GOOGLE_CLIENT_ID` | For Google login | - | Google OAuth Web client ID |

Example `backend/.env`:

```env
PORT=5000
NODE_ENV=development
TRUST_PROXY=false
MONGO_URI=mongodb://localhost:27017/loginsystem
JWT_SECRET=replace-with-a-long-random-secret
JWT_ACCESS_EXPIRE=15m
REFRESH_TOKEN_EXPIRE_DAYS=7
COOKIE_SAME_SITE=lax
DISABLE_RATE_LIMIT=false
RATE_LIMIT_LOGIN_MAX=10
RATE_LIMIT_REGISTER_MAX=10
RATE_LIMIT_RESET_MAX=5
RATE_LIMIT_REFRESH_MAX=30
RATE_LIMIT_ACCOUNT_MAX=10
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
CLIENT_URL=http://localhost:3000
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```

`EMAIL_SERVICE`, `EMAIL_USER`, and `EMAIL_PASS` may be omitted for development. The email helper logs that password-reset email delivery was simulated instead of sending a real message.

### Frontend Variables

| Variable | Required | Default / Example | Purpose |
|----------|----------|-------------------|---------|
| `REACT_APP_API_URL` | No | `http://localhost:5000/api` | Backend API base URL |
| `REACT_APP_GOOGLE_CLIENT_ID` | For Google login | - | Google OAuth Web client ID |

Example `frontend/.env`:

```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```

Create React App reads frontend variables at build/start time. Restart the frontend process after changing them.

## Local Development

### 1. Install dependencies

From the repository root:

```bash
npm install --prefix backend
npm install --prefix frontend
```

### 2. Start MongoDB

Start a local MongoDB service or provide a MongoDB Atlas connection string in `MONGO_URI`.

### 3. Configure environment variables

Create both environment files from the templates and update `MONGO_URI`, `JWT_SECRET`, email credentials, frontend URL, and Google client ID as needed.

Generate a strong JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 4. Start the backend

```bash
cd backend
npm run dev
```

The API is available at `http://localhost:5000`. The health endpoint is `http://localhost:5000/api/health`.

### 5. Start the frontend

Open a second terminal:

```bash
cd frontend
npm start
```

The application opens at `http://localhost:3000`. The user guide is available at `http://localhost:3000/docs`.

You can also run the two processes from the repository root:

```bash
npm run server
npm run client
```

## Google OAuth Setup

1. Create an OAuth 2.0 Web client in Google Cloud Console.
2. Add `http://localhost:3000` to **Authorized JavaScript origins**.
3. Set the client ID in both `backend/.env` and `frontend/.env`, or use `GOOGLE_CLIENT_ID` on the backend and let the frontend retrieve it from `/api/auth/google-client-id`.
4. Restart both applications after changing OAuth configuration.

For production, replace the local origin with the exact HTTPS frontend origin.

## API Reference

All auth routes use the `/api/auth` prefix.

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| `POST` | `/register` | Public | Register and start a session |
| `POST` | `/login` | Public | Log in and issue an access token plus refresh cookie |
| `POST` | `/refresh` | Refresh cookie | Rotate the refresh token and return an access token |
| `POST` | `/logout` | Public | Revoke the refresh token and clear the cookie |
| `POST` | `/google` | Public | Verify Google credentials and create or log in to an account |
| `GET` | `/google-client-id` | Public | Return the configured Google client ID |
| `POST` | `/forgot-password` | Public | Start password-reset email delivery |
| `POST` | `/reset-password/:token` | Public | Set a new password using a valid reset token |
| `GET` | `/me` | JWT | Return the authenticated user profile |
| `PUT` | `/update-profile` | JWT | Update profile fields |
| `PUT` | `/change-password` | JWT | Change password and revoke refresh-token sessions |
| `DELETE` | `/delete-account` | JWT | Delete the account and its sessions |
| `GET` | `/api/health` | Public | Return API health status |

Protected routes require:

```http
Authorization: Bearer <access-token>
```

## Authentication Flow

1. Login or registration creates an access JWT and an HTTP-only refresh cookie.
2. React stores the access JWT only in memory, not in `localStorage` or `sessionStorage`.
3. Axios attaches the access JWT to protected API requests.
4. When an access token expires or a protected request returns `401`, Axios calls `/api/auth/refresh` once and retries the request.
5. The backend validates and rotates the refresh token, preserving token-family reuse detection.
6. Reuse of an already-consumed refresh token revokes the token family.
7. Logout revokes the active refresh token and clears the browser cookie.

## Password-Reset Flow

1. The user submits an email address.
2. The server creates a random reset token and stores only its SHA-256 hash and expiry.
3. The server sends a reset link containing the original token.
4. The reset endpoint hashes the supplied token, checks expiry, and updates the password.
5. Existing refresh-token sessions are revoked after a successful reset.
6. The API returns the same generic response for known and unknown emails.

Reset links expire after 10 minutes.

## Testing

Run all test suites from the repository root:

```bash
npm test
```

Run individual suites:

```bash
npm run test:api
npm run test:frontend
npm run build
```

Backend tests use Vitest, Supertest, and an in-memory MongoDB server. Frontend tests use React Testing Library through Create React App.

## Production Deployment

### Backend

Set at least:

```env
NODE_ENV=production
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>/<database>
JWT_SECRET=<long-random-secret>
CLIENT_URL=https://app.example.com
COOKIE_SAME_SITE=lax
TRUST_PROXY=true
DISABLE_RATE_LIMIT=false
```

Use `COOKIE_SAME_SITE=none` only when frontend and backend are on different sites. In that configuration, the refresh cookie must be sent over HTTPS and `NODE_ENV=production` enables the Secure cookie attribute.

Set `TRUST_PROXY=true` only when the hosting platform uses a trusted reverse proxy. Set it to `false` or omit it for direct public backend access.

Deploy both `backend/.env` variables and a reachable MongoDB instance according to the hosting provider's environment-variable and secret-management system.

### Frontend

Set variables before building:

```env
REACT_APP_API_URL=https://api.example.com/api
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```

Add the production frontend origin to Google Cloud Console and set `CLIENT_URL` on the backend to the exact frontend origin.

A frontend and backend on different registrable domains require HTTPS, matching CORS credentials settings, and `COOKIE_SAME_SITE=none`.

## Continuous Integration

GitHub Actions runs on pushes and pull requests targeting `main` or `master`:

- Installs backend dependencies with `npm ci`
- Runs the backend Vitest suite on Node.js 22
- Installs frontend dependencies with `npm ci`
- Runs frontend tests in CI mode
- Creates a production frontend build

[![ Application Architecture diagram](https://gitdiagram.com/diagram-badge.svg)](https://gitdiagram.com/abhisheksinghcodebase/authentication-system-mern?utm_source=readme&utm_medium=badge)

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, testing expectations, branch conventions, and pull-request guidelines.

Please do not commit `.env` files or credentials. Keep secrets in the hosting platform or a local environment file ignored by Git.

## License

This project is licensed under the [ISC License](LICENSE).

Copyright (c) 2027 Abhishek Singh.
