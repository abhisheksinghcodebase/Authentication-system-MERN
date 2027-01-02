# Contributing

Thank you for helping improve Authentication-system-MERN.

## Development setup

Requirements:

- Node.js 22 or later
- MongoDB running locally or a MongoDB connection URI
- npm

```bash
npm ci --prefix backend
npm ci --prefix frontend
cp backend/.env.example backend/.env
```

Edit `backend/.env` with your MongoDB URI and JWT secret, then start the services:

```bash
npm run server
npm run client
```

The API uses `http://localhost:5000` and the frontend uses `http://localhost:3000`.

## Branching

Create a focused branch from `main`:

```bash
git switch -c fix/short-description
```

Use `feat/`, `fix/`, `docs/`, or `chore/` prefixes.

## Tests

Run the complete suite and production frontend build before opening a pull request:

```bash
npm test
npm run build
```

For a faster focused check, use `npm run test:api` or `npm run test:frontend`.

## Pull requests

- Keep the change scoped to one issue.
- Add or update tests for behavior changes.
- Document environment or deployment changes.
- Never commit `.env` files or credentials.
- Reference the issue with `Fixes #<issue-number>`.
