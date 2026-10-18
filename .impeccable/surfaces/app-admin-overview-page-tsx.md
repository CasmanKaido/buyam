---
version: 1
slug: "app-admin-overview-page-tsx"
primary_target: "app/admin/overview/page.tsx"
related_targets: ["app/components/staff-navigation.tsx"]
---

# Owner overview

Scope: extension of the staff workspace at `/admin/overview`. Mode: Operate. Approved in conversation: pending order stages, cancellations/refunds, quote versus recorded costs and staff activity, using local sample data. No new visual world or concept roll: this is a precisely scoped extension.

## Direction contract

THESIS: Make outstanding work and incomplete cost evidence visible before the owner opens an order. Use actionable rows rather than decorative metrics.

OWN-WORLD: Inherit BuyAm's green text, pale green ground, Arial, plain links and restrained borders. Preserve existing navigation and queue conventions.

STORY: Scan workflow counts, open urgent order controls, compare purchase/freight in USD against the accepted quote version, then inspect attributed staff actions. Missing data stays missing.

FIRST VIEWPORT: Staff navigation and owner heading lead into a compact work summary and a priority list. Linked queue rows carry counts; cost comparisons and a chronological activity list follow below.

FORM: Directly specified workspace extension; no seed key required. Signature interaction: each attention row names the outstanding action and opens its order controls. Code-first app screen.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

No new raster assets or design-system changes are needed. Existing unrecorded actors are not fabricated. New staff actions are recorded atomically with their successful mutation.
