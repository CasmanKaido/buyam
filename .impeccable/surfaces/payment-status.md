# Payment status

Mode: Operate. Narrow extension of the existing staff status-list pattern; code-led, no comp or assets.

## Direction contract

THESIS: Staff can distinguish waiting payments from provider-confirmed failure and exceptions, then open the relevant order. No analytics or summary-card grid.
OWN-WORLD: Inherit BuyAm's black/Inter/teal workspace, compact heading, labelled native filters, record pager and divider-based activity rows. Preserve global tokens.
STORY: Understand TEST-only scope, filter by status or exact order ID, read saved receipt and recovery information, review the order. No manual paid-status override.
FIRST VIEWPORT: Heading and Refresh above a short sandbox explanation, then status/order filters and count. Rows lead with amount and plain-language status; reference wraps on phones.
FORM: Existing email-status composition adapted to payments. Seed: not applicable, precisely specified local extension. GET filters reset the page; empty/error states offer clear recovery links. Recovery stopping is distinct from payment failure.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Scoped finish evidence — 20 October 2026

Verdict: **SHIP for this payment-status UI extension**, from the independent finish reviewer; no material visual fixes remained. The extension reuses the incumbent staff workspace, filters, pager, status badges and divider-based records. It adds no CSS, tokens, visual-system changes or shipping raster assets. `DESIGN.md` and `.impeccable/design.json` are preserved.

The reviewer validated five disposable synthetic review captures in `.impeccable/review/payment-status/`: `desktop.png` (1280 × 900), `mobile.png`, `mobile-empty.png` and `mobile-error.png` (390 × 844), and `user-1280.png` (1280 × 720). These cover the populated desktop/phone surface, phone empty and invalid-input states, and the default desktop viewport. They are review evidence rather than shipping imagery or proof of production records. No raster provenance sidecars are needed for new shipping assets because none were introduced.

Supplied browser checks passed for applying filters, invalid order ID feedback and recovery through **Reload all payments**. The 390px check reported no horizontal overflow. The detector reported no findings for the changed TSX files (`[]`). This records the supplied review results; the documentation pass did not rerun the browser or detector.

Separate supplied functional evidence reports passing real-database authorization/privacy, filters and pagination checks, 148 unit tests, build and HTTP checks. These results are distinct from screenshot evidence. The UI verdict does not certify the whole app or establish production payment readiness. Automatic scheduler approval remains pending, and provider replay is blocked by HTTP 429; deployment, automation and replay completion are not claimed. Recovery eligibility copy correctly says that a scheduled worker must run, and TEST receipts do not mark real orders paid or start purchases.

Preexisting metadata drift observed during documentation: `DESIGN.md` assigns color strings to `rounded.field`, `rounded.panel` and `spacing.panel`, despite its prose describing dimensional values. `PRODUCT.md` also retains an earlier general integration-pause statement alongside its later sandbox and database-backed test-fulfilment amendments; the design sidecar retains the earlier scoped payment-provider caveat. These incumbent documents were left unchanged because this extension introduces no visual-system change and their refresh is outside this scoped append.
