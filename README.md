# Shea Batch Passport

Phase 0 foundation for an offline-first, mobile-first shea batch passport prototype.

## Requirements

- Node.js 20.19+ (or 22.12+) and pnpm 10.18.3
- If pnpm is not installed, install it with `npm install --global pnpm@10.18.3`

## Setup

```sh
pnpm install
Copy-Item .env.example .env
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` when configuring the Supabase client. The app shell does not connect to Supabase until a client is explicitly requested.

## Commands

```sh
pnpm dev
pnpm build
pnpm preview
pnpm lint
pnpm typecheck
pnpm test
```

The production build includes an installable PWA manifest and precaches the app shell and static assets for offline startup after the first successful load.

## Environment variables

| Variable                 | Purpose                                   |
| ------------------------ | ----------------------------------------- |
| `VITE_SUPABASE_URL`      | Supabase project URL                      |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anonymous client key |

Never put a Supabase service-role key or other secret in a `VITE_` variable.

## Phase 0 boundaries

This foundation includes route placeholders, locale switching, shared accessible components, local schema, domain types, a PWA shell, and a privacy-focused Supabase schema. Batch capture, sync behavior, marketplace features, SMS, and payments are intentionally not implemented.
