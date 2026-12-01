# Shea Batch Passport

## Product context

Shea processors in women-led cooperatives in Northern Ghana, with low connectivity and varying literacy, record how a batch of shea butter was made using voice-prompted steps, photos, and a short handwritten Batch Code, mostly offline. When there is signal, a batch syncs to a server. Buyers can browse a marketplace or enter the Batch Code to view a passport with a journey timeline, evidence photos, documents, and trust level, then send an enquiry. The processor receives enquiries by SMS and replies with 1 (Yes), 2 (No), or 3 (Call me).

### Hard requirements

- Offline-first, mobile-first, large touch targets, and picture-first UI.
- English plus eight Northern Ghanaian languages. Local-language resources stay empty until native-speaker review. All UI strings must use i18n.
- Never describe a product as "certified"; display documents issued by other bodies only.
- Public pages must never expose exact location, supplier names, or contact details.
- Trust levels are `self_declared`, `evidence_backed`, and `verified`.

## Stack

- Vite, React, TypeScript (strict), Tailwind CSS, react-router
- vite-plugin-pwa, Dexie, i18next, react-i18next
- Supabase client library only for now
- Vitest
- pnpm

## Phase list

0. Foundation: project shell, shared UI, offline-ready PWA shell, local schema, domain types, and privacy-safe database schema.
1. Batch capture: processor-guided batch recording, voice prompts, photos, and Batch Codes.
1.5A. Multilingual platform: English plus eight local-language translation workflows, Dexie-persisted language selection, safe English fallback, and audio manifest/loading plumbing. Do not invent local-language translations or implement audio playback.
2. Synchronization: queue and sync locally recorded batches when connectivity returns.
3. Buyer experience: marketplace, public batch passports, documents, and enquiries.
4. Enquiry replies: SMS delivery and processor replies using 1, 2, or 3.

Work only on Phase 0 unless explicitly asked to advance phases.

## Folder conventions

- `src/app/`: processor area and routes under `/app`.
- `src/market/`: buyer area and routes under `/market`.
- `src/passport/`: public passport route `/b/:code`.
- `src/lib/`: database, sync, code, hash, Supabase, and SMS integration boundaries.
- `src/i18n/`: locale registry, namespaced translation files, i18next loading/fallback configuration, audio manifest, and translation context.
- `src/components/`: reusable UI components shared by all areas.
- `src/types/`: shared domain types.
- `supabase/schema.sql`: database schema, access policies, and safe public view.
- `supabase/seed/`: seed data scripts when needed.

## Coding rules

- Keep components small and focused; follow the existing folder boundaries.
- Use strict TypeScript and never use `any`.
- Never hardcode user-facing UI strings; add English strings to their namespace source file. Local-language translations require reviewer approval.
- Buttons must be accessible and have touch targets at least 48px high and wide.
- Keep personal, supplier, and precise location data private; expose only explicitly safe fields.
- Do not implement batch recording, synchronization behavior, SMS, payments, or marketplace functionality in Phase 0.
- Do not claim products are certified.
- Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` before finishing any task.
