# Ethio Smart Backend

Backend API for a task marketplace built with NestJS, Prisma, PostgreSQL, Redis-backed notifications, payments, and AI-assisted tasker matching.

## Overview

This service powers the core marketplace flows for:

- user registration, login, OTP verification, and JWT auth
- tasker profile creation and admin verification
- service listing and category management
- booking and service request workflows
- payment integration
- notifications with queue processing and Firebase push delivery
- AI-powered tasker search, embeddings, and resume generation

Swagger is exposed at `/api` when the server is running.

## Stack

- NestJS 11
- Prisma 7
- PostgreSQL
- Redis and BullMQ
- Firebase Admin
- Hugging Face Transformers for embeddings and resume generation

## Main Modules

- `auth`: registration, login, OTP verification, JWT strategy
- `users`: user profile and tasker profile creation
- `admin`: admin-side user and tasker management
- `services`: marketplace service creation and lookup
- `category`: service categories
- `bookings`: booking lifecycle
- `request`: service request flow
- `payment`: payment initiation and verification
- `notifications`: queue-backed notifications and FCM push
- `ai`: semantic search, embeddings, and AI resume generation

## Getting Started

### Prerequisites

- Node.js 20+
- npm
- PostgreSQL
- Redis if notifications queue processing is enabled

### Install dependencies

```bash
npm install
```

### Required environment variables

Create a `.env` file with the values your environment needs.

```bash
PORT=3002
DATABASE_URL=postgresql://user:password@localhost:5432/dbname
JWT_SECRET=replace-with-a-secure-secret

# Redis
REDIS_URL=redis://localhost:6379

# Chapa
CHAPA_SECRET_KEY=your_chapa_secret_key
CHAPA_PUBLIC_KEY=your_chapa_public_key
CHAPA_BASE_URL=https://api.chapa.co

# Chapa payouts (transfers)
# We target CBETETAA (CBE Birr). For Chapa transfer API, this maps to numeric bank_code 128.
# The backend currently sends 128 for payout transfers.
CHAPA_PAYOUT_BANK_CODE=128

# Payout calculation
# Platform commission percentage used to compute:
# platformFee = amount * (PLATFORM_FEE_PERCENT/100)
# taskerAmount = amount - platformFee
PLATFORM_FEE_PERCENT=10

# Brevo / email
BREVO_SMTP_PASS=your_brevo_api_key

# Firebase Cloud Messaging
FCM_PROJECT_ID=your_firebase_project_id
FCM_CLIENT_EMAIL=your_firebase_client_email
FCM_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

Notes:

- `DATABASE_URL` is required by Prisma.
- `JWT_SECRET` is required for auth.
- `REDIS_URL` is required if BullMQ notification processing is enabled.
- Firebase variables are required only if you send push notifications.
- Chapa variables are required only if payment endpoints are used.

### Prisma

Generate the Prisma client:

```bash
npx prisma generate
```

Run migrations in your target database:

```bash
npx prisma migrate deploy
```

For local development, if you are actively changing the schema:

```bash
npx prisma migrate dev
```

## Running the App

### Development

```bash
npm run start:dev
```

### Production build

```bash
npm run build
npm run start:prod
```

By default the app listens on `PORT` or falls back to `3002`.

Swagger docs are available at:

```text
http://localhost:3002/api
```

## AI Features

The AI module supports:

- semantic tasker search using vector similarity
- tasker profile embedding generation
- AI resume generation for taskers

Provider selection for text generation:

- Local development: Ollama (`qwen3:4b`)
- Production: Groq (`llama-3.3-70b-versatile`)

Hugging Face model used for embeddings:

- `sentence-transformers/all-MiniLM-L6-v2`

### Model cache behavior

The app uses a shared cache under `.cache/huggingface` at the project root.

This is important because:

- models are pre-downloaded during `npm run build`
- the runtime AI services read from the same cache location
- the deployment does not depend on a temporary cache inside `node_modules`

## Scripts

```bash
npm run build       # prisma generate + nest build + model predownload
npm run start       # start app
npm run start:dev   # watch mode
npm run start:prod  # run compiled app from dist
npm run lint        # eslint
npm run test        # unit tests
npm run test:e2e    # end-to-end tests
```

## Docker

This repository includes a `Dockerfile` and `docker-compose.yml` for local container-based development.

Start with Docker Compose:

```bash
docker compose up --build
```

Current compose setup starts:

- the NestJS API service
- a PostgreSQL container

Before using it in shared or production-like environments, review and replace any local-only credentials or defaults in `docker-compose.yml`.

## Render Deployment

Use the following settings when deploying to Render:

```bash
Build command: npm install && npm run build
Start command: npm run start:prod
```

Deployment notes:

- `npm run build` compiles the app and runs `postbuild`
- `postbuild` downloads the Hugging Face embedding model into `.cache/huggingface`
- the runtime services reuse that same cache location
- on a fresh build, Render will download the embedding model again

Recommended Render environment variables:

```bash
NODE_ENV=production
PORT=10000
DATABASE_URL=<your_database_url>
JWT_SECRET=<your_jwt_secret>
REDIS_URL=<your_redis_url_if_enabled>
CHAPA_SECRET_KEY=<your_chapa_secret_key_if_used>
CHAPA_PUBLIC_KEY=<your_chapa_public_key_if_used>
CHAPA_BASE_URL=https://api.chapa.co
BREVO_SMTP_PASS=<your_brevo_api_key_if_used>
FCM_PROJECT_ID=<your_firebase_project_id_if_used>
FCM_CLIENT_EMAIL=<your_firebase_client_email_if_used>
FCM_PRIVATE_KEY=<your_firebase_private_key_if_used>
```

## Data Model Summary

Core roles and flows in the schema include:

- `User` and `Tasker`
- categories, services, and service requests
- bookings, reviews, and reports
- payments, payouts, and refunds
- notifications and device tokens
- tasker embeddings and AI resumes

Tasker lifecycle states:

- `PENDING`
- `APPROVED`
- `REJECTED`
- `SUSPENDED`

## Testing

Run the main test suites with:

```bash
npm run test
npm run test:e2e
```
