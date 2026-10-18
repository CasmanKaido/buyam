# Staff quote pricing

Mode: Operate. Ordinary extension of the existing staff quotation form.

THESIS: Staff enter the verified whole-cart product total, then explicitly apply current owner allowances, service fee and FX. Package verification remains a separate required step.
OWN-WORLD: Preserve neutral black, Inter, teal text actions, native fields and existing queue disclosures. No new visual system, imagery, analytics or decorative panels.
STORY: Product total → optional pricing action → visible rule/source/expiry → editable fees → package verification → issue quotation.
FIRST VIEWPORT: Keep the product input and pricing action together. Supporting copy explains replacement of fees and FX; revisions initially retain their issued amounts.
FORM: Disable editable amounts during retrieval, retain all entries on failure, clear percentage service fee if its product basis changes, announce success/errors, and require staff confirmation before issue. Suggestions do not approve quotes or lock business policy.
FINISH: Check desktop1280×900 and phone390×844, configured and unavailable states, product-change recovery and successful approval. No comp; code-led incumbent extension. Automatic reference attribution stays beside the applied rate.

## Finished surface evidence — 18 October 2026

The independent finish review returned **SHIP**, with no material visual fixes. The documenter inspected `app/admin/queue.tsx`, the shared styles in `app/styles.css`, `app/dark-theme.css`, `app/dashboard.css` and `app/spend-theme.css`, and the full-page captures `.impeccable/review/staff-pricing/desktop.png`, `mobile.png` and `desktop-paused.png` (desktop viewport 1280×900; phone viewport 390×844).

The finished controls retain the incumbent neutral-black panels, Inter hierarchy, teal text action, inset fields, native confirmation checkbox and teal final action. Pricing application sits directly after the product total; replacement scope and rule version/expiry follow it. Charge fields remain two columns on desktop and stack on the phone. Package measurement verification stays visibly separate from the final price/charges/FX confirmation. The paused capture preserves the manually entered allowance and shows a visible manual-entry recovery message. These are surface-specific patterns, not an approved change to the shared visual system.

Code evidence confirms that loading disables editable amounts, errors preserve entered values, success/errors use status/alert semantics, a product edit clears a percentage-derived service fee, an expired applied rate blocks submission, a manual FX edit clears the applied suggestion, and amount changes clear the final confirmation. Captures establish layout and visible states; this documentation pass does not independently certify the complete workflow or accessibility.

`PRODUCT.md`, `DESIGN.md` and `.impeccable/design.json` remain unchanged. Pre-existing token drift is recorded without canonizing or repairing it: `DESIGN.md` frontmatter assigns color strings to `rounded.field`, `rounded.panel` and `spacing.panel`, while the shipped styles use actual length values for field/panel geometry and spacing. This ordinary extension has no authorization to revise the shared token contract.
