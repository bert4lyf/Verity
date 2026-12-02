# Shea Batch Passport

Offline-first, mobile-first foundation and processor capture core for a shea batch passport prototype, with a reviewer-led multilingual platform.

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
pnpm i18n:export
pnpm i18n:import
pnpm i18n:check
```

The production build includes an installable PWA manifest and precaches the app shell and static assets for offline startup after the first successful load. Processor profiles, batches, evidence photos, and Batch Codes are stored on-device in Dexie. No sync or Supabase requests are made by processor capture.

Sync is currently a local prototype simulation. `VITE_SYNC_MODE=simulated` waits for `VITE_SIMULATED_SYNC_DELAY_MS` milliseconds (default `1500`) and changes only the local batch sync status; it makes no upload or backend request. `VITE_SYNC_MODE=supabase` selects a placeholder provider that intentionally throws `not implemented yet`. Replace that provider implementation when a backend sync contract is available.

## Translation workflow

The English source strings live under `src/i18n/locales/en/`, split into `common`, `setup`, `wizard`, `batch`, `errors`, and `sms` namespaces. Local-language JSON files intentionally start empty. Missing local-language text falls back to English; do not add unreviewed translations.

Run `pnpm i18n:export` to create `translations/export.csv`. A translator fills in the language columns, keeps all `{{placeholders}}` unchanged, preserves the reply digits 1, 2, and 3, avoids the words “certified” and “certificate”, and returns the UTF-8 CSV. Then run `pnpm i18n:import` to validate and write the translations into the matching locale JSON files. `pnpm i18n:check` reports coverage and validation warnings. To promote a locale after review, run `pnpm i18n:promote -- dag`; promotion is blocked until processor namespaces have 100% coverage and pass validation.

Draft languages are hidden from the picker by default. Set `VITE_SHOW_DRAFT_LANGUAGES=true` in the environment to expose them with a draft marker. The selected locale is stored in Dexie and its namespace files are cached for offline use. The first processor visit shows language selection before cooperative setup.

Noto Sans is self-hosted through `@fontsource/noto-sans` so Latin Extended and IPA characters remain available offline without a font CDN.

`lucide-react` supplies the small set of consistent 24px functional icons used for camera capture, connectivity, document rows, and status labels.

The shared visual system uses CSS variables and Tailwind tokens for the registry palette, accessible focus treatment, and trust-level labels. `pnpm lint` also checks that UI components do not add raw hex colors, shadows, or gradients.

Audio plumbing reads `src/i18n/audio-manifest.json` and looks for `public/audio/{language}/{key}.opus`, falling back to `.mp3`. Keep the target below 2 MB of audio per language. Audio playback is not implemented.

## Environment variables

| Variable                       | Purpose                                                        |
| ------------------------------ | -------------------------------------------------------------- |
| `VITE_SUPABASE_URL`            | Supabase project URL                                           |
| `VITE_SUPABASE_ANON_KEY`       | Supabase publishable/anonymous client key                      |
| `VITE_SHOW_DRAFT_LANGUAGES`    | Show draft local languages in the picker; defaults to `false`  |
| `VITE_SYNC_MODE`               | `simulated` (default) or `supabase` placeholder                |
| `VITE_SIMULATED_SYNC_DELAY_MS` | Simulated local sync delay in milliseconds; defaults to `1500` |

Never put a Supabase service-role key or other secret in a `VITE_` variable.

## Scope

The current processor core supports a local cooperative profile, resumable five-stage batch capture, compressed and hashed photo/video evidence, offline Batch Codes, packing, and a local detail view. `fake-indexeddb` is a development-only dependency used to test Dexie persistence and schema upgrades without a browser or network.

Batch Code checksum details: prefix letters map to values 6–31 (`A`–`Z`), digits map to 0–9, and check characters index into the alphabet in `src/lib/code.ts`. For character values `v_i` (prefix followed by number, with `i` starting at 1), the first character is `(13 + sum(i * v_i)) mod 32` and the second is `sum((2 * i + 1) * v_i) mod 32`. This makes the documented example `TAM-0417-K9` valid.

Synchronization, Supabase calls, audio playback, SMS sending, marketplace features, and payments are intentionally not implemented. SMS message templates and SMS encoding estimates are included for translation review only.
