# Phase 1.5B design plan

## Plan

- Define the specified registry palette, typography, focus treatment, spacing, and radii as shared CSS variables and Tailwind tokens.
- Use a plain, narrow landing page; a sunlight-readable processor workspace with separated actions, list rows, a numbered stage list, and a safe-area-aware action bar; and a buyer record/table layout that expands to two columns on desktop.
- Rebuild shared controls around explicit labels, text-based statuses, compact functional icons, visible errors, and 48px minimum targets.
- Preserve existing routes, data behavior, accessibility labels, and translation keys; add only new English copy where the design requires it.

## Avoid-list review

An initial card dashboard and oversized centered hero would look generic and conflict with the brief. The revised approach uses different structures for each area: no repeated card grid, no hero art, no decorative heading icons, and no movement or shadow effects. Trust uses icon, wording, and restrained color together; stage numbers indicate sequence, not decoration.

## Screenshot self-review

- At 360px, the buyer table headings broke inside words. They are now hidden at phone widths while the empty state remains readable; the full table headings remain visible at tablet and desktop widths.
- The long Batch Code wrapped its final character on phones. It now uses 32px type with tighter tracking below 640px and keeps the requested 40px type and wider tracking above that breakpoint.
- Re-captured the affected states, including the home list with exactly three batches. Reviewed all requested screen states at 360px, 768px, and 1280px; no document-level horizontal overflow was found. Also checked the main routes at 180px CSS width as a 200% zoom approximation.
