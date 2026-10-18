# Quotation submission and recovery

New quotation submissions require an `Idempotency-Key` UUID. The website creates one per attempt and keeps it through retries. The server validates the request, fingerprints the normalized contents, and atomically saves the quotation with a customer-scoped reservation in `quote_submissions`. Migration `20261017193918_quotation_idempotency.sql` is applied.

- A first submission returns 201 and its capability token.
- Retrying the same key and contents returns 200 with the existing quotation ID and current status. It never issues another capability token or restarts review timing.
- Changing contents under an already-saved key returns 409 and the existing ID. The original quotation remains unchanged.
- The authenticated recovery endpoint, `/api/v1/quotes/submissions?request=UUID`, returns only the owning customer's quotation ID. Browser database access to the reservation table and creation function is denied.

The cart checks for an unfinished submission on reload and offers **View saved request** or **Start a new request instead**. Recovery uses the verified customer's account access. Only the random submission UUID is added to session storage; delivery contacts and capability tokens are not stored by recovery. Existing cart draft storage is unchanged.

Reservations last while their quotation exists. This protects retries of one attempt; a new UUID represents a new intentional request. It does not detect equivalent carts submitted independently across tabs or devices. If browser storage is unavailable, retries in the current page retain their key, but reload recovery cannot be guaranteed.

## Verification

90 unit tests, type checking, production build, isolated production authorization tests, and full demo acceptance passed. Real Supabase tests confirmed two concurrent submissions produce one quotation, conflicting retries preserve it, recovery is owner-scoped, and browser roles cannot read reservations or call the creation function. Rollback SQL tests cover atomic failure, independent customer keys, capability preservation and replay after workflow updates. Disposable remote fixtures were removed.

Browser refresh recovery passed at desktop and 390px mobile widths: the saved-request notice appeared, another submission was disabled, the account link opened the correct quotation, and fixture inspection found exactly one quotation and reservation. Repeat manually with `npm run preview:recovery`. This command creates an isolated demo copy and delays the response after saving. Submit a synthetic sample request, reload when the terminal reports COMMITTED, then open the saved request. Press Enter to assert one quotation and remove the fixture. It does not change the main preview or contact providers.

Shared abuse limits, expiring/revocable quote links, reliable email, list pagination and live payment/fulfilment remain separate launch gates.
