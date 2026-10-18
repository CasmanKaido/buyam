# Automatic USD/NGN reference rate

Admin → Rates & timing → Manage estimate pricing → Exchange-rate method → **Automatic reference rate + extra NGN**.

The owner enters a fixed additional naira amount per dollar. BuyAm rounds the published USD/NGN reference to two decimals, then adds that amount in integer kobo. Example: ₦1,380 reference + ₦5 addition = ₦1,385 per USD. The addition is not a percentage and never compounds on yesterday's BuyAm rate.

The reference comes from [ExchangeRate-API's open-access USD endpoint](https://www.exchangerate-api.com/docs/free), which updates daily, needs no API key and requires attribution. Admin shows the provider, published update time, reference and effective BuyAm rate. Customer estimates show the effective rate and provider link. This is an indicative reference, not a guarantee of the bank, card, parallel-market or dollar purchase rate BuyAm can execute.

## Updates and safeguards

- Automatic mode is opt-in; existing/manual configurations keep working. Actual owner pricing and additions remain unset. Test example amounts were removed.
- The server retrieves the reference when automatic pricing is saved or an enabled automatic estimate is requested. Next's server fetch cache revalidates hourly; there is no separate scheduled worker or minute-by-minute feed. The owner addition stays fixed while the reference changes.
- Responses must be successful USD-based data with a positive numeric NGN rate, valid update timestamps and a plausible daily update interval. Future-dated, missing, discontinued, malformed and stale data are rejected. Requests use a fixed HTTPS host, reject redirects and time out after eight seconds.
- Reference validity ends at the earlier of 36 hours after publication or one hour after its advertised next update. A cached reference can be used only within that window. No expired-reference or guessed-rate fallback is allowed; the customer can request a staff quotation instead.
- Saving automatic pricing derives the reference, effective rate and expiry on the server. Browser-supplied rates and feed metadata are ignored. Existing owner-only version checks and private pricing history remain in effect. Automatic rules can still be paused using their saved reference snapshot during a feed outage.
- New estimates use the current valid reference plus the saved addition. Previously issued quotes, accepted orders and Paystack amounts remain fixed. Other fees and verified package/shipping prerequisites still apply.

The existing pricing JSON stores the selected mode, addition and save-time reference snapshot; estimate responses include the actual reference used. No database migration or new public table was needed.

## Listing price recovery

Each cart item now has **Read listing again**. It uses the same authenticated, quota-limited importer and signed receipt path. The latest details open in the existing confirmation form with the original quantity. Save item replaces that one line; Back to cart preserves it. Cart edits are disabled while a read is pending, duplicate reads are prevented, and late/cancelled responses cannot overwrite another selection. A 45-second timeout preserves the cart. A manual fallback drops the unverified price and requires review rather than retaining a stale signed price.

## Verification

122 unit tests passed, including wrong-direction/missing/future/stale/discontinued feed cases, exact addition arithmetic, invalid additions, snapshot validation, paused expired snapshots and provider failures. Production build/typecheck and protected API regression passed. Real Supabase tests verified automatic saves, server rejection of a forged reference, owner addition, attributed exact NGN estimates, invalid additions and pause, alongside the full existing multi-account journey.

Browser tests used disposable synthetic items/packages/allowances with a real public reference. The observed ₦1,332.35 reference + ₦5 produced ₦1,337.35/USD and an ₦80,241 cart estimate. Reread cancel preserved the original line; save replaced one line and retained two units. Desktop/mobile Impeccable review returned ship with no material fixes. No paid product extraction, email or live payment was used in these browser checks.
