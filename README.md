# Shea Batch Passport

Offline-first, mobile-first foundation and processor capture core for a shea batch passport prototype.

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

The production build includes an installable PWA manifest and precaches the app shell and static assets for offline startup after the first successful load. Processor profiles, batches, evidence photos, and Batch Codes are stored on-device in Dexie. No sync or Supabase requests are made by processor capture.

## Environment variables

| Variable                 | Purpose                                   |
| ------------------------ | ----------------------------------------- |
| `VITE_SUPABASE_URL`      | Supabase project URL                      |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anonymous client key |

Never put a Supabase service-role key or other secret in a `VITE_` variable.

## Scope

The current processor core supports a local cooperative profile, resumable five-stage batch capture, compressed and hashed photo/video evidence, offline Batch Codes, packing, and a local detail view. `fake-indexeddb` is a development-only dependency used to test Dexie persistence and schema upgrades without a browser or network.

Batch Code checksum details: prefix letters map to values 6–31 (`A`–`Z`), digits map to 0–9, and check characters index into the alphabet in `src/lib/code.ts`. For character values `v_i` (prefix followed by number, with `i` starting at 1), the first character is `(13 + sum(i * v_i)) mod 32` and the second is `sum((2 * i + 1) * v_i) mod 32`. This makes the documented example `TAM-0417-K9` valid.

Synchronization, Supabase calls, audio prompts, marketplace features, SMS, and payments are intentionally not implemented.
