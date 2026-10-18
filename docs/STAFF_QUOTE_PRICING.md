# Staff quote pricing

Inside **Quotation requests → Prepare quotation**, enter the verified product total for the entire request, then choose **Use current pricing rules**. Revisions start with their issued amounts; nothing is replaced until staff choose the action.

The server reads the owner's enabled cart pricing rules and fills US delivery, customs, Nigerian delivery, service fee and NGN-per-USD rate. Percentage fees use the entered product total, rounded half-up to USD cents. Automatic mode resolves a fresh reference plus the owner's fixed NGN addition; the form shows attribution, publication time, rule version and FX expiry. Shipping continues to use current USD/kg rules and separately verified per-unit package measurements.

Staff may edit charges or enter them manually. Applying rules clears the final price confirmation; changing a percentage fee's product basis clears that fee and asks for recalculation or manual entry. Loading disables amount edits; failures retain existing values. An applied expired rate blocks this form's submission until refreshed or explicitly replaced manually. Staff must confirm the price, charges and FX before issuing. These are preparation safeguards, not mandatory business-policy enforcement: staff approval APIs continue to accept authorized manual pricing.

`POST /api/v1/admin/quote-pricing` is an origin-checked, staff-only, bounded JSON preview. It requires an editable quotation and its current state version. It never changes quotes, accepts orders or reserves payment. Owner pricing changes after preparation do not silently rewrite prepared or issued quotes; final approval retains existing version/conflict and shipping validation.

Paused, absent, stale or unavailable pricing leaves manual preparation available with recovery guidance. The same enable/pause switch currently controls cart estimates and staff prefill. Actual business rates remain unset; synthetic fixture values are not launch configuration.

## Verification

- Unit checks cover exact percentage rounding, fixed zero fees, invalid product amounts, pause, expiry and automatic reference consistency.
- Supabase checks cover anonymous/customer denial, staff access, stale-version conflict, paused rules and unchanged issued quote snapshots.
- The disposable browser fixture is `npm run preview:recovery -- --quote-pricing`; its rates, contacts and records are synthetic and removed at exit.
