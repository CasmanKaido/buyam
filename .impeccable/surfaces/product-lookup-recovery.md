---
version: 1
slug: product-lookup-recovery
primary_target: app/shopping-intake.tsx
---
# Recoverable product lookup

Mode: Operate, ordinary extension of the confirmed black/teal/Inter shopping workbench. No comp, seed, imagery or token replacement applies.

THESIS: Saved product reads survive a page refresh and explain queued, reading and interrupted states without losing the cart.
OWN-WORLD: Existing link form, secondary text actions, notices and item confirmation remain. No new cards, panels or CSS.
STORY: Customer submits a link, sees a truthful queue/reading message, refreshes and resumes the same job. An interrupted read offers Resume saved lookup or manual entry. Ready details still require confirmation. Rereads retain the original item until Save.
FIRST VIEWPORT: Status follows the product-link field; recovery actions sit there too. Existing cart and estimate placement remain. The confirmation form is reused on completion.
FORM: Server ownership/idempotency, bounded private worker leases and paid-call quota apply. Polling never starts extraction. Receipt timestamps stay tied to the actual read. Background mode is opt-in until a worker is configured; synchronous fallback stays available when disabled. Local draft contains only canonical URL, IDs and timestamp.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
