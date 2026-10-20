# Mobile browser acceptance —20October2026

## Scope and evidence

This is Chromium browser viewport coverage, not physical-device, touch-gesture, Safari, Android-keyboard, screen-reader or full accessibility certification. One initial batched review and one local confirmation pass preserved the existing black/Inter/teal visual system. No new illustrations, design world, claims, payment mode or business rates were introduced.

The hosted app was inspected at390×844, with320×740 checks on sign-in/order and1280×800 desktop companions. Real temporary customer sign-in, cart continuity, delivery form, accepted/revised quote, expandable quote history, order shipping details, saved total and sandbox-checkout availability were inspected. The form was not submitted from the browser, and no product fetch or new provider payment ran in this milestone. The first fixture readiness attempt failed before review and cleaned up safely; the retry completed its real API assertions and cleanup. Safe stage labels now distinguish temporary account creation/sign-in from shipping readiness without logging credentials.

| Surface | Result |
| --- | --- |
| Shop, manual confirmation, cart | Fit390px; editable manual item and unknown price worked |
| Sign-in | Fit320px/390px; customer cookie sign-in returned to the preserved cart |
| Delivery | Fields stacked; full contact/address form and request action visible without page overflow |
| Accepted quote | Both items, long names, weight pricing, saved NGN63,017.50, revision history and order link fit390px |
| Order | Fit320px/390px; saved amount, actual/billable weights and Paystack TEST action visible |
| Customer overview | Fit390px; navigation, stacked records, summary and next-step sections remained available |

No page-level horizontal overflow was measured on these rendered hosted states. This does not forbid intentional horizontally scrollable workspace navigation or establish keyboard/gesture behavior. Mobile sign-out and staff editing were not certified in this pass; an attempted offscreen sign-out did not yield a confirmed navigation before fixture cleanup. Earlier desktop sign-out/staff API coverage remains separate.

## Fixed

Several mobile header targets measured27–40px high, the alternate-entry disclosure36px and the dashboard brand/shopping CTA32–42px. `app/spend-theme.css` now gives these controls at least44px height below700px, makes the cart44×44px, and adjusts header spacing below380px. Inline prose links retain their normal text presentation. Desktop rules retain their original sizes.

The confirmation used a copied local app and a new disposable demo file, leaving the user's port3100 server and existing demo records untouched. Measurements confirmed all changed targets at44px on320px/390px, no page overflow, and unchanged desktop sizing at1280px. Waiting-quote/product order also remained readable at390px. New local demo data and the preview are disposable; evidence under `.impeccable/review/mobile-acceptance/` is ignored by Git.

## Verification and limits

Typecheck and an isolated production Webpack build passed. The initial isolated Turbopack build could not resolve the external node_modules symlink; no project configuration was changed to work around it. This is not a fresh production Turbopack certification. The automatic edit hook reported no deterministic issue. The manual detector reported existing palette/type/radius documentation advisories; none of those existing values changed and no suppression was added. Inter remains the user-confirmed reference choice.

The actual business owner, USD0.50/kg actual-weight rule and rate history were preserved. Temporary hosted customers/staff/quotes/orders/email/activity/quota records and the browser-only Mobile QA headphones draft were removed. No email, real funds, purchase, shipment or Paystack event replay occurred. Physical-device browser/keyboard/touch testing, mobile sign-out/staff editing, owner cookie login, email callbacks/delivery and provider-dashboard replay remain separate checks.

## Deployed confirmation

Vercel completed its configured production build for commit `61848df2ec797a9e3e2d75140e82deaad148d318` and marked deployment `buyam-staging-ku3ijgpoo-cassidyladdens-projects.vercel.app` Ready. The stable staging site was reloaded at390px: all seven changed shared-header/disclosure targets measured44px and document width equaled viewport width390px. The deployed screenshot and source/deployment evidence are saved locally in the ignored review folder. The viewport was reset and the temporary Vercel tab closed. No billing or protection settings changed.
