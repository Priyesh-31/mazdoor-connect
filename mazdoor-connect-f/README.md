# MazdoorConnect

MazdoorConnect is a worker marketplace for connecting skilled and general workers in rural and semi-urban India directly with customers in nearby cities. Workers can create profiles, set their rates, manage availability, and receive job requests. Customers can discover workers, contact them directly, create jobs, and leave reviews.

The project is organized as two applications:

- `mazdoor-connect-f` - React frontend built with Vite and Tailwind CSS.
- `mazdoor-backend` - Express REST API backed by PostgreSQL and Prisma.

The frontend can run in a local demo mode without a backend, or it can use the API for persistent authentication, worker profiles, jobs, and reviews.

## Features

### For customers

- Browse workers by category.
- Search workers by name, skill, or location.
- Filter by availability and daily rate.
- View worker profiles, experience, ratings, reviews, and contact details.
- Create job requests for workers.
- Track bookings from the dashboard.
- Review work after the assigned worker marks it completed.

### For workers

- Register with a phone number and OTP.
- Create a profile with category, location, bio, experience, and daily rate.
- Toggle availability from the dashboard.
- Update profile information.
- View incoming job requests.
- Accept requests and mark work as completed.
- Track completed work and earnings.

### Platform features

- Customer and worker roles.
- JWT-based sessions when the backend is enabled.
- OTP authentication through Twilio.
- Hindi and English interface translations.
- Responsive layouts for mobile and desktop.
- Explicit local demo mode using browser storage for frontend development.
- Helmet security headers, CORS configuration, request logging, and rate limiting on the API.

## Application flow

1. A customer or worker opens the registration page and enters a phone number.
2. The application sends an OTP request.
3. The user verifies the OTP and either logs in or completes registration.
4. Workers add their skills and profile information.
5. Customers search and filter the worker directory.
6. A customer creates a job request for a worker.
7. The worker updates the job status as work progresses.
8. The customer reviews completed work.

## Technology stack

### Frontend

- React 18
- Vite 5
- React Router 6
- Tailwind CSS 3
- JavaScript with JSX

### Backend

- Node.js with ES modules
- TypeScript
- Express 4
- Prisma 5
- PostgreSQL (the schema is compatible with Supabase)
- Redis for OTP TTLs and distributed rate limiting
- JSON Web Tokens (`jsonwebtoken`)
- Twilio SMS OTP
- Zod validation
- `bcryptjs`
- Helmet
- CORS
- Morgan
- Express rate limit
- Pino structured logging
- Sentry error tracking when `SENTRY_DSN` is configured
- Socket.IO realtime job events
- OpenAPI/Swagger documentation

## Repository structure

```text
MazdoorApp/
├── mazdoor-connect-f/              # React/Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── api/                    # API client and demo-mode store
│   │   ├── components/             # Shared UI components and modals
│   │   ├── context/                # Auth, language, app, and toast state
│   │   ├── data/                   # Seed worker data and categories
│   │   ├── pages/                  # Home, workers, profile, auth, dashboard
│   │   ├── App.jsx                 # Client-side routes
│   │   ├── i18n.js                 # English and Hindi translations
│   │   └── index.css               # Tailwind and application styles
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
└── mazdoor-backend/                # Express/Prisma API
    ├── prisma/
    │   └── schema.prisma           # PostgreSQL data model
    ├── src/
    │   ├── config/                 # Database configuration
    │   ├── controllers/            # Auth, worker, and job handlers
    │   ├── middleware/             # Authentication and role guards
    │   ├── routes/                 # REST route definitions
    │   ├── services/               # OTP and JWT services
    │   ├── domain/                 # Job state machine and rating rules
    │   ├── openapi.ts              # OpenAPI document
    │   └── index.ts                # Express application entry point
    ├── .env.example
    └── package.json
```

## Prerequisites

- Node.js 22 (CI and local validation) or 24 (the current Vercel build runtime)
- npm
- PostgreSQL for backend mode
- A Twilio account and phone number for real SMS OTP delivery

The frontend demo mode does not require PostgreSQL, Twilio, or the backend.

## Quick start: frontend demo mode

Demo mode is the fastest way to explore the interface. It includes the original 11 sample profiles (Ramesh Kumar, Suresh Yadav, and others) from `src/data/workers.js`, with category, name, availability, and rate filters. A visible demo banner labels the sample data; bookings and contact actions are simulated. Users, OTPs, jobs, and sessions stay in browser `localStorage`.

```powershell
cd mazdoor-connect-f
npm install
Set-Content .env.local 'VITE_USE_BACKEND=false'
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Demo mode is enabled only when `VITE_USE_BACKEND=false` is set explicitly. Demo OTP verification is handled locally, so no SMS provider is required.

## Run with the backend

### 1. Install frontend dependencies

```powershell
cd mazdoor-connect-f
npm install
```

Create `mazdoor-connect-f/.env.local`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_USE_BACKEND=true
```

`VITE_API_URL` may point to a deployed API in production. Only variables prefixed with `VITE_` are exposed to the browser; never put private secrets in the frontend environment file.

### 2. Configure the backend

```powershell
cd ..\mazdoor-backend
npm install
Copy-Item .env.example .env
```

Set real, private values in `mazdoor-backend/.env`:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="your pooled PostgreSQL connection string"
DIRECT_URL="your direct PostgreSQL connection string"
JWT_SECRET="generate-a-long-random-secret"
JWT_EXPIRES_IN="7d"
TWILIO_ACCOUNT_SID="your-account-sid"
TWILIO_AUTH_TOKEN="your-auth-token"
TWILIO_PHONE_NUMBER="+1xxxxxxxxxx"
FRONTEND_URL="http://localhost:5173"
OTP_EXPIRY_MINUTES=10
OTP_LENGTH=6
OTP_MAX_ATTEMPTS=5
OTP_MODE=dummy
DUMMY_OTP=123456
```

For local development without Twilio, keep `OTP_MODE=dummy`. The configured
`DUMMY_OTP` is returned by the development API and displayed in the verification
screen. Set `OTP_MODE=twilio` only after configuring valid Twilio credentials.

Do not commit `.env` files or real database, JWT, or Twilio credentials. The example file is only a template; replace any placeholder or previously used credential before deployment.

### 3. Create/update the database schema

```powershell
cd mazdoor-backend
npx prisma generate
npm run db:migrate -- --name init
```

The Prisma datasource expects PostgreSQL and reads `DATABASE_URL` and `DIRECT_URL`.

### 4. Start the API

Development mode watches for source changes:

```powershell
npm run dev
```

The API listens on [http://localhost:5000](http://localhost:5000) by default. Verify it is running:

```powershell
Invoke-RestMethod http://localhost:5000/health
```

Expected response shape:

```json
{
  "status": "ok",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

### 5. Start the frontend

In a second terminal:

```powershell
cd mazdoor-connect-f
npm run dev
```

With `VITE_USE_BACKEND=true`, frontend requests are sent to the configured API. API or database failures are shown as errors; the client does not silently switch to demo data. To use demo data, set `VITE_USE_BACKEND=false` explicitly and restart the frontend.

## Docker development

The root `docker-compose.yml` starts the API, PostgreSQL, and Redis together:

```powershell
docker compose up --build
```

The API is available at [http://localhost:5000](http://localhost:5000), Redis at `localhost:6379`, and PostgreSQL at `localhost:5432`. The API container applies committed Prisma migrations before starting.

## Frontend routes

| Route | Description | Access |
|---|---|---|
| `/` | Landing page, categories, and how it works | Public |
| `/workers` | Searchable and filterable worker directory | Public |
| `/workers/:id` | Worker profile | Public |
| `/worker/:id` | Backward-compatible worker profile route | Public |
| `/about` | Project information and contact section | Public |
| `/register` | Login and registration with OTP | Public |
| `/dashboard` | Jobs, earnings, profile, and availability | Authenticated |

## REST API

The API base URL is `/api`.

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/send-otp` | Send an OTP to a phone number |
| `POST` | `/auth/register/worker` | Register a worker and profile |
| `POST` | `/auth/register/customer` | Register a customer |
| `POST` | `/auth/login` | Log in with phone and OTP |
| `GET` | `/auth/me` | Return the authenticated user |

### Workers

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/workers` | List workers with category, search, rate, and availability filters |
| `GET` | `/workers/:id` | Return one worker profile and reviews |
| `PATCH` | `/workers/profile` | Update the authenticated worker profile |
| `PATCH` | `/workers/availability` | Set the authenticated worker's availability with `{ "available": true }` |

### Jobs and reviews

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/jobs` | Create a job as a customer |
| `GET` | `/jobs/my` | List jobs for the authenticated user |
| `PATCH` | `/jobs/:id/status` | Update job status |
| `POST` | `/jobs/reviews` | Submit a review for a completed job |

### Geo search and ranking

`GET /workers` accepts cursor and location parameters:

```text
/api/workers?lat=26.8467&lng=80.9462&radiusKm=10&limit=20&cursor=<nextCursor>
```

Worker profiles store latitude and longitude. The API calculates great-circle distance, excludes workers outside the requested radius, and returns `distanceKm` and `rankingScore`. Ranking combines availability, Bayesian rating, and distance.

The response includes:

```json
{
  "pagination": {
    "limit": 20,
    "nextCursor": "cursor-or-null",
    "hasMore": false
  }
}
```

### Trust and safety

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/safety/reports` | Report another user |
| `POST` | `/safety/blocks/:userId` | Block another user |
| `DELETE` | `/safety/blocks/:userId` | Remove your own block |
| `GET` | `/safety/blocks` | List your own blocks |
| `GET` | `/safety/admin/reports` | List open reports as an admin |
| `GET` | `/safety/admin/workers` | List workers awaiting verification as an admin |
| `PATCH` | `/safety/admin/reports/:id` | Resolve or dismiss a report |
| `PATCH` | `/safety/admin/workers/:userId/verification` | Verify or reject a worker |

### Notifications

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/notifications` | List notifications for the authenticated user |
| `PATCH` | `/notifications/:id/read` | Mark one owned notification as read |
| `PATCH` | `/notifications/read-all` | Mark all owned notifications as read |

Notifications are created for new job requests, job status changes, and submitted reviews.

### Realtime events

Socket.IO clients authenticate with `handshake.auth.token`. Authorized participants can subscribe with `job:subscribe` and exchange `chat:message` events. The server sends `notifications:changed` to authenticated user rooms after a database commit; the dashboard refreshes notifications and jobs on that event and on reconnect. Chat is live-only, with membership and blocking checked for every message and recipient.

### API documentation

Interactive Swagger UI is available at:

```text
http://localhost:5000/api/docs/
```

Protected endpoints require:

```http
Authorization: Bearer <jwt>
```

The server applies a general request limit and a stricter limit to authentication/OTP routes. CORS is restricted to `FRONTEND_URL`.

## Data model

The Prisma schema contains these entities:

- `User` - phone, name, role, and relationships to profiles, jobs, and reviews.
- `OTP` - phone verification code, expiry, usage state, and creation time.
- `WorkerProfile` - category, location, bio, daily rate, experience, availability, ratings, and photo URL.
- `Job` - customer, worker, title, description, agreed rate, schedule, completion state, and optional review.
- `Review` - rating and comment associated with one completed job.

Job statuses are:

```text
PENDING -> ACCEPTED -> IN_PROGRESS -> COMPLETED
       \-> CANCELLED
```

## Useful commands

### Frontend

```powershell
npm run dev       # Start Vite development server
npm run build     # Create a production build
npm run preview   # Preview the production build locally
```

### Backend

```powershell
npm run dev       # Start API with tsx watch
npm start         # Start API without file watching
npm run db:migrate # Create/apply a development migration (pass -- --name <name>)
npm run db:deploy  # Apply committed migrations in deployment
npm run db:studio # Open Prisma Studio
```

## Deployment checklist

1. Provision a managed PostgreSQL database.
2. Set a new, strong `JWT_SECRET`.
3. Configure Twilio credentials and a verified sender number.
4. Set `FRONTEND_URL` to the deployed frontend origin.
5. Set `VITE_API_URL` to the deployed API base URL and `VITE_USE_BACKEND=true`.
6. Run `npx prisma generate` and `npm run db:deploy` in the backend deployment.
7. Build the frontend with `npm run build`.
8. Serve the frontend's `dist` directory with a static host.
9. Confirm `/health`, authentication, worker search, job creation, and review submission.
10. Rotate any credentials that may have been used during local development.

## Security and privacy notes

- Keep backend `.env` files out of version control.
- Use separate credentials for development and production.
- Use HTTPS for deployed frontend, API, and OTP callbacks.
- Treat phone numbers and job information as personal data.
- Restrict database access to the backend and use least-privilege credentials.
- Do not use seed/demo phone numbers or browser localStorage as production authentication.
- Configure Redis in production so OTP expiry, failed-attempt counters, and rate limits work across API instances.

## Accessibility and low-bandwidth support

- The interface supports English and Hindi translations.
- Worker search exposes browser voice input when `SpeechRecognition` is available, using `en-IN` or `hi-IN`.
- The frontend is installable as a PWA and includes a small service-worker app shell/cache fallback for intermittent connectivity.
- Search results use loading skeletons and explicit error states instead of silently substituting data.

## Current limitations and future improvements

- The frontend demo store is intended for development and demonstrations, not durable production storage.
- Real SMS OTP delivery depends on Twilio configuration and account restrictions.
- Payment collection and escrow are not implemented.
- Image upload/storage is represented by an optional `photoUrl`; an upload provider can be added later.
- Automated tests cover authentication, pagination, authorization, OTP consumption, job concurrency, transaction rollback and reviews. Real Redis multi-instance concurrency and production load testing remain to be run.
- The dashboard provides authenticated live chat; persisted chat history and cross-instance socket delivery remain future work.
- Production deployment should add backups, alerting, provider-specific WhatsApp configuration, and a migration baseline review for an existing Supabase database.

## Contributing

1. Create a feature branch.
2. Keep frontend and backend changes scoped to the feature.
3. Update this README when setup, routes, or environment variables change.
4. Run the relevant build and API checks before opening a pull request.
5. Never include secrets, local database files, or generated credentials in commits.

## License

No license file is currently included in this repository. Add an explicit license before distributing the project publicly.


## Security and integration verification

Run backend checks from ../mazdoor-backend:

```sh
npm run typecheck
npm test
npm run db:check
```

The default suite overrides database/Redis environment settings before imports. Search tests apply the baseline and platform migrations to an in-memory PGlite PostgreSQL engine. HTTP tests mock persistence; socket tests use real local Socket.IO connections with mocked persistence. Redis OTP tests validate reservation/consumption contracts; a real multi-instance Redis concurrency test remains a deployment validation step.

For actual Prisma/PostgreSQL integration, create an empty, disposable local database named `mazdoor_validation`, then run:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://<user>:<password>@127.0.0.1:5432/mazdoor_validation'
npm run test:postgres
```

This suite refuses remote hosts or other database names, applies all committed migrations, and writes synthetic users, OTPs, jobs, reviews and notifications. It checks registration through review, ownership, blocking, concurrent OTP consumption, concurrent status retries, rollback when notification insertion fails, and the raw-rating repair migration. Use only a disposable database; the suite creates test records and a temporary failure-injection trigger. CI runs it against its own PostgreSQL service. No validation tests were run against Supabase.

Validation runs passed 64 default backend tests (December 20, 2026), 6 real PostgreSQL integration tests, and 21 frontend tests, plus strict TypeScript, frontend lint and production build. The integration tests and complete booking browser checks used a separate database with synthetic records. Subsequent read-only Supabase checks and live routing checks are described below; the updated application has not yet been deployed to production.

The browser smoke test covered customer registration, worker discovery and profile rates/reviews, booking creation, worker acceptance/start/completion, customer review submission and persistence after refresh, notification display, live chat, and blocking/unblocking. After blocking, a new booking returned 403 and the socket rejected a chat message. A production preview also opened offline with its cached JavaScript/CSS. Dummy OTP was used only on the isolated development API; real SMS delivery was not tested.

Run frontend checks here:

```sh
npm run lint
npm test
npm run build
```

The build generates a versioned service-worker precache containing HTML, JavaScript, CSS, manifest and icon. API responses, credentials and chat are never cached. Offline mode opens the application shell and shows connectivity errors for live data; it does not permit offline transactions.

### Deployment configuration

Set the Vercel project root to this frontend directory, build with npm run build, and publish dist. [vercel.json](./vercel.json) provides SPA fallback for direct links and refreshes. Redeploy to apply it; changing the local file does not change the live site. Set VITE_USE_BACKEND=true and VITE_API_URL to the HTTPS API URL ending in /api before building.

Vercel builds require an explicit `VITE_USE_BACKEND` choice. A live-service build (`true`) also requires a public HTTPS `VITE_API_URL` ending in `/api`; missing settings and localhost API URLs fail the build so an incorrectly configured release does not replace the current deployment. Set `VITE_USE_BACKEND=false` only for an intentionally published, visibly labeled demo. The service worker is served without caching so browsers can discover new releases.

On December 19, 2026, the existing `mazdoor-connect-mh7n` Vercel project received a published CDN routing rule named `MazdoorConnect SPA pages`. It rewrites `^/(?:workers(?:/[^/]+)?|worker/[^/]+|about|register|dashboard|safety)/?$` to `/index.html`. Direct page requests now return HTTP 200; assets and API paths are excluded. This repairs routing on the existing older frontend deployment without publishing the local application changes. Review or remove this project rule when changing the app's routes; project rules run before deployment rules.

Production API startup rejects dummy OTP and missing required settings. Use a strong JWT_SECRET, OTP_MODE=twilio, real Twilio credentials, database URLs, Redis, and the exact frontend origin. TRUST_PROXY_HOPS must match your hosting topology; do not blindly trust forwarded IP headers. Run prisma migrate deploy against the intended database as a release step, never db push.

Use `/ready` as the hosting readiness check: it returns 200 only when PostgreSQL and configured Redis respond, or 503 after a dependency failure or a five-second deadline. It exposes no connection details and disables caching. `/health` remains a lightweight process liveness check. Both checks are separate from the application request quota. Production startup also rejects placeholder SMS credentials, unsupported connection URL protocols, a non-HTTPS frontend origin, and invalid proxy hop counts.

When the API has `NODE_ENV=development`, REST and Socket.IO allow the configured frontend plus `localhost` and `127.0.0.1` on Vite ports 5173 and 4173. This lets both the development server and production preview connect locally. Production permits only `FRONTEND_URL`; unrelated local ports are not included.

If db:check reports a rejected tenant/user, first check that the Supabase project is active: a paused or restoring project can produce this pooler error even with correct connection strings. Wait for restoration before checking settings against the provider's Connect panel locally; never paste secrets into chat or commit them. The configured project was resumed on December 19, 2026, using the existing credentials. Read-only checks confirmed the required columns and all three migrations applied. The local worker API and both Vite frontends returned a successful empty list: this database contained zero worker profiles. No synthetic test records were added to Supabase.

### Behavior and limits

- Worker search computes review averages, distance and ranking before pagination. The cursor includes score, ID and filter identity. Results are consistent while source data is unchanged; live rating/availability updates can move records between pages. For large scale, add spatial indexes and maintained rating aggregates after measuring query plans.
- Job mutations and notification inserts commit together. Repeated status updates preserve completion timestamps and do not duplicate notifications. Booking POSTs do not yet have a client idempotency key for lost HTTP responses.
- Job lists include review state; duplicate reviews return 409. New review aggregates store the raw average. Search/profile reads calculate from reviews, so historical smoothed values do not distort discovery. The `20261201000000_normalize_ratings` migration repairs stored historical aggregates; it was tested locally and applied to the configured Supabase database on December 19, 2026. Apply it to other deployment databases as part of their release.
- WebSocket authentication uses handshake.auth.token. Server-selected user rooms deliver notification invalidations. Chat validates membership, current account/block state and token expiry per message; it is live-only and has no stored history. Multiple API instances still require a Socket.IO Redis adapter for cross-instance delivery.
- Safety navigation lists your blocks; administrators also see reports and a verification queue. Verification records an administrator's decision; document collection and automated identity checks are not implemented.
- Nearby search uses voluntary coordinates, which are public profile data. Account and peer blocks prevent app interactions; they cannot retract contact details that were already public.
- Demo mode is a limited frontend preview. It does not emulate Redis, authorization, moderation or real-time behavior and must not be used as evidence of backend correctness.
