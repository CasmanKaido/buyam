# Shared quotation link lifecycle

## Current status —18October2026

Migration `supabase/migrations/20261018012706_quote_link_lifecycle.sql` is applied to BuyAm Supabase after reconnecting the connector. Local and remote migration versions match. The lifecycle rollback SQL and all seven existing SQL regression suites passed. The production build/typecheck passed; the updated live multi-account journey passed link expiry/revocation, retained owner acceptance, shopping, test fulfilment and shared quotas; all temporary test users, business records and account counters were removed. No email was sent.

Database advisors found no new warnings: server-only tables retain intentional RLS/no-public-policy notices; the existing [leaked-password protection warning](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) remains an Auth setup item.

## Behavior

- The original request link expires seven days after creation, independently of the quoted price's acceptance deadline.
- Approval email links continue to expire with the issued quotation (currently24hours). A later approval can therefore provide a new bounded continuation after the original request link expires.
- **Shared quote links → Turn off shared links** disables both link types. Revocation is permanent for this quotation in this milestone, including future continuation hashes; re-enabling/reissuing sharing is not implemented. Later approval emails use the account URL after revocation.
- Revocation requires a verified owning customer or assigned staff, is version-checked, records its actor in the database audit, and is idempotent. The customer UI is shown only in owning-account projections.
- A signed-in customer retains account access and can accept a valid quote through their account. Revocation does not cancel an order, alter pricing or erase data.
- Secret hashes stay server-only. Capability-only responses still hide delivery contacts and sharing controls. Tokens remain in fragments, not server URL parameters.
- Both reads and acceptance enforce expiry/revocation. Acceptance includes the capability digest in its transaction and rechecks current database time and revocation under the workflow lock; a stale pre-revocation read cannot authorize a later commit.
- An unavailable fragment tries owning-account access. When unavailable there too, the page clears its previous quote content and offers sign-in. It does not renew or reveal the old secret.

Existing original links are backfilled to creation +7days when the migration runs; links older than that stop working while account access remains. Local demo data upgrades with the same rule. No already downloaded or viewed information can be recalled.

## Local verification

96 unit tests, typecheck, production build, isolated production authorization suite and full demo regression passed. Demo checks cover successful revocation, old-link404, retained private owner access and repeat revocation. Browser review at1280px and390px confirmed the expiry explanation, action/loading state and sharing-off confirmation. A disposable fixture was removed without touching the main preview. `npm run preview:recovery -- --links` repeats this fixture.

The mechanical UI scan returned no findings. Fresh Impeccable finish review: **ship**, scoped to the sharing disclosure/action/success; unavailable-link recovery inspected in source only. Documenter preserved the incumbent design system. Those UI verdicts cover the reviewed controls; database/API verification is recorded separately above.
