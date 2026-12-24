# DEKA POST — All-in-One Digital Tools Platform

DEKA POST is an independent, modular digital ecosystem built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma**, and a centralized **Tool Engine**.

## Architecture

- **Frontend & Design System** (`src/app/`, `src/components/`): Deep navy/charcoal & electric blue theme with Light/Dark/System support (`color-scheme` + FOUC prevention), responsive desktop navigation, and mobile bottom navigation.
- **Centralized Tool Engine** (`src/lib/tools/`): Registry-driven tools with Zod input/output schemas, lifecycle tracking (`IDLE → VALIDATING → PROCESSING → COMPLETED / FAILED`), and automatic credit refunds on failure.
- **Authentication & RBAC** (`src/lib/auth.ts`): `bcryptjs` password hashing, HTTP-only `jose` JWT sessions, role hierarchy (`GUEST < FREE < PRO < PREMIUM < ADMIN`), and security audit logs.
- **Atomic Credit Engine** (`src/lib/credits.ts`): Transactional balance updates with idempotency keys and negative-balance prevention.
- **Indonesian Payment Gateway Adapter** (`src/lib/payments/gateway.ts`): Extensible `MIDTRANS` and `MAYAR` checkout + server-side webhook signature verification.
- **Modular AI Provider Layer** (`src/lib/ai/provider.ts`): Configurable Google Gemini and OpenAI adapters with timeout handling, fallback, and token tracking.

## Local Setup

```bash
pnpm install
npx prisma db push
npx prisma generate
pnpm dev
```

## Running Tests & Production Build

```bash
pnpm exec vitest run
pnpm run build
```

## Environment Variables (`.env`)

- `DATABASE_URL`: SQLite (`file:./dev.db`) for local dev, or PostgreSQL connection string for production/Supabase.
- `AUTH_SECRET`: 32+ character secret for signing JWT session cookies.
- `GEMINI_API_KEY` / `OPENAI_API_KEY`: Optional server-side keys for AI Studio.
- `MIDTRANS_SERVER_KEY` / `MAYAR_API_KEY` / `MAYAR_WEBHOOK_SECRET`: Optional server-side keys for live Indonesian payment checkout and webhook verification.
