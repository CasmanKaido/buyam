# Weight-based shipping

Local demo implementation while Supabase and payment integration remain paused. New cart quotations require configured shipping rules and staff-confirmed package measurements. Historical single-item demo requests retain their manual shipping field; old quotations are not repriced.

## Admin

Open `/admin` → Shipping rates → Manage shipping rules. Configure USD per kg, actual weight or higher of actual/volumetric, carrier divisor and billing increment (0.1, 0.5 or 1 kg). No rate is silently seeded. The displayed 5000 divisor is an editable example, not a verified carrier rule. The current browser QA configuration is illustrative $10/kg, higher-of method, divisor 5000 and 0.5 kg increments.

In Prepare quotation, confirm each cart line's shipping package weight/dimensions **per unit**. Quantities are taken from saved cart lines on the server. This model assumes one package per requested unit, without consolidated packing. Staff must confirm that assumption; consolidation/multiple cartons per unit require a later packing model.

Volumetric kg = length × width × height in centimeters / configured divisor. For the higher-of method, all dimensions are mandatory. Each unit's higher weight rounds up to the billing increment, then multiplies by quantity. The sum of billable kg × USD/kg rounds once to USD cents. International shipping is computed on the server, overriding any client-supplied shipping charge. The full USD quotation converts to kobo using its saved NGN/USD rate.

Example (illustrative): 0.8 kg, 30 × 20 × 10 cm, divisor 5000 → 1.2 volumetric kg → 1.5 billable kg at 0.5 kg increments → $15 at $10/kg.

## Measurement provenance

The importer reads explicitly unit-labelled structured measurements and requests normalized kg/cm measurements from the optional extraction service. Package, product and unknown bases stay distinct. Missing values stay null; no packaging estimate is fabricated. Product dimensions never prefill staff package fields. Imported package dimensions are suggestions until staff verifies them. Client-submitted measurements are sanitized and never authorize a payment amount.

## Saved quotations

Each version stores its rate/method/divisor/increment, per-line confirmed measurements/quantities, actual/volumetric/billable kg, computed shipping cost and confirmation time. The customer quotation, history, accepted order and checkout show the saved calculation. Changing rates affects future quotations/revisions only; revisions still require fresh customer acceptance. Concurrent settings writes and stale quotation rules are rejected. Warehouse weight remains an operational observation; it never automatically debits the customer.

## Release boundary

Settings and shipping snapshots currently persist only in the local demo store. Production settings endpoints return 404; production cart persistence remains pending. Before launch: agree real carrier rates and packing/rounding rules, migrate rate history/measurements/quote snapshots to the authenticated database, require owner access for rate policy, record attributed rate changes, and validate representative shipments. Fiat/crypto payments are deferred and no payment-provider code was added.
