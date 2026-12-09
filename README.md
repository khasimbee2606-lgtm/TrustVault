# TrustVault — Secure Cloud Document Management System

TrustVault is a production-oriented secure cloud drive and document-sharing platform featuring private file storage, granular `VIEW` and `DOWNLOAD` permissions, immediate access revocation, and a tamper-evident SHA-256 hash-chained audit log backed by PostgreSQL.

## Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS, Lucide React, React Router
- **Backend:** Node.js, Express.js, REST API, Helmet, Express Rate Limit, Multer
- **Database & ORM:** PostgreSQL, Prisma ORM
- **Authentication & Security:** Server-side `Session` store, HTTP-only cookies, `bcrypt` password hashing, SHA-256 hash-chained `AuditLog` with PostgreSQL append-only trigger

## Project Structure

```text
TrustVault/
├── backend/
│   ├── prisma/
│   │   ├── migrations/          # SQL migrations + PostgreSQL append-only trigger
│   │   └── schema.prisma        # User, Session, Document, DocumentPermission, AuditLog
│   ├── scripts/
│   │   └── start-embedded-db.js # Optional local PostgreSQL 16 launcher for dev/testing
│   ├── src/
│   │   ├── config/env.js
│   │   ├── lib/prisma.js
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── app.js
│   │   └── server.js
│   ├── storage/uploads/         # Private disk storage (never exposed statically)
│   └── tests/security.test.js   # Automated backend security verification suite
├── frontend/
│   └── src/
│       ├── api/
│       ├── components/
│       ├── context/
│       ├── pages/
│       └── utils/
├── .env.example
├── README.md
├── THREATS.md
└── PROMPTS.md
```

## Installation

1. Clone the repository and install dependencies across root, backend, and frontend:

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

2. Create environment files from `.env.example`:

```bash
cp .env.example backend/.env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example backend/.env
```

## Environment Variables

Configure the following variables in `backend/.env`:

| Variable | Description | Example |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment (`development` or `production`) | `development` |
| `PORT` | Express API server port | `4000` |
| `CLIENT_ORIGIN` | Allowed frontend origin for CORS + cookies | `http://localhost:5173` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/trustvault?schema=public` |
| `SESSION_SECRET` | HMAC secret for hashing session tokens | `replace-with-random-64-char-hex` |
| `SESSION_TTL_HOURS` | Server-side session lifetime in hours | `24` |
| `MAX_FILE_SIZE_MB` | Maximum single upload file size in MB | `100` |
| `UPLOAD_DIR` | Private filesystem directory for stored files | `./storage/uploads` |
| `INVITE_TTL_DAYS` | Lifetime in days for pending email invitations | `7` |
| `SMTP_HOST` | Optional SMTP server host for invitation emails | `smtp.example.com` |
| `SMTP_PORT` | SMTP port (`587` or `465`) | `587` |
| `SMTP_SECURE` | Use implicit TLS (`true` for 465, `false` for STARTTLS) | `false` |
| `SMTP_USER` / `SMTP_PASS` | Optional SMTP authentication credentials | — |
| `SMTP_FROM` | Sender address for invitation emails | `TrustVault <no-reply@trustvault.local>` |

For frontend builds pointing to a separate API domain, set `VITE_API_URL` (defaults to `/api` via Vite proxy in development).

## Database Setup

Ensure PostgreSQL is running (or start the included embedded PostgreSQL server for local development):

```bash
npm --prefix backend run db:embedded
```

In another terminal, apply migrations and generate the Prisma client:

```bash
npm run db:migrate
npm run db:generate
```

## Running Locally

Start both backend API (`http://localhost:4000`) and frontend dev server (`http://localhost:5173`):

```bash
npm run dev
```

## Running Automated Security Tests

With PostgreSQL running and migrated:

```bash
npm test
```

## Development Demo Accounts (Dev/Test Only)

When running with `NODE_ENV=development`, TrustVault automatically provisions three hashed test accounts on API startup (never created in `production`):

| Role | Email | Password |
| --- | --- | --- |
| Owner | `owner@trustvault.test` | `Owner@123` |
| User A | `user1@trustvault.test` | `User@123` |
| User B | `user2@trustvault.test` | `User@123` |

You can also run the development seed script manually:

```bash
npm --prefix backend run seed:dev
```

## Deployment Instructions

1. **Provision PostgreSQL:** Create a dedicated PostgreSQL 15+ database and configure `DATABASE_URL` with least-privilege credentials.
2. **Configure Secrets:** Set `NODE_ENV=production`, a strong random `SESSION_SECRET`, `CLIENT_ORIGIN=https://your-domain.com`, and a persistent private disk volume for `UPLOAD_DIR`.
3. **Run Migrations:** Execute `npm --prefix backend run prisma:migrate` and `npm --prefix backend run prisma:generate`.
4. **Build Frontend:** Run `npm run build` to generate static assets in `frontend/dist` and serve them behind HTTPS (Nginx, Caddy, or a CDN) while proxying `/api/*` to the Express backend (`npm --prefix backend start`).
5. **HTTPS Cookies:** Keep TLS enabled in production so `httpOnly` + `secure` session cookies are transmitted strictly over HTTPS.
