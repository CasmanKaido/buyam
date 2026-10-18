# Focused BuyAm interface documentation

Scope: distillation of the incumbent BuyAm interface following the request for a simpler, less confusing shopping experience like SP3ND. This record describes the implementation and inspected evidence; it does not authorize a new visual identity or revise product truth.

## Evidence

- Direction: `.impeccable/surfaces/app-shopping-intake-tsx.md`; durable context: `PRODUCT.md`.
- Implementation inspected: `app/layout.tsx`, `app/components/site-header.tsx`, `app/shopping-intake.tsx`, `app/admin/queue.tsx`, `app/quote/[id]/page.tsx` and `app/styles.css`.
- All eight required captures were present and visually inspected: `.impeccable/review/simple-shop-desktop.jpg`, `simple-shop-mobile.jpg`, `simple-cart-desktop.jpg`, `simple-cart-mobile.jpg`, `simple-admin-desktop.jpg`, `simple-admin-mobile.jpg`, `simple-quote-desktop.jpg` and `simple-quote-mobile.jpg`.
- Desktop captures are 1440px wide; mobile captures are 390px wide. They show empty intake, a one-item sample cart, a compact eight-request staff queue and an approved quotation. These are local demo states, not evidence of live purchasing, real payment or successful store extraction.

## Incumbent compatibility

BuyAm retains its wordmark and arrow, Arial/sans-serif typography, off-white canvas (`#f6f8f2`), dark-green text (`#183b2d`), green primary actions (`#1b5d43`), green-grey dividers (`#dce4d7`) and white rounded form surfaces. Underlined secondary actions, pale status badges and the established focus-visible outline continue the same interface language. The change uses SP3ND's emphasis on a short introduction and dominant link action as a hierarchy reference; it does not import that site's branding.

The empty shopping surface now has a single compact heading, one explanation and a wide product-link field/action. Its maximum width is 820px and it has no empty summary sidebar. A filled cart expands to 1040px and uses a 1.7:1 main/summary grid with a 48px gap. Cart rows rely on dividers; one white summary carries the preview subtotal, shipping uncertainty and delivery action. Below 700px the input/action stack and the summary follows the cart in a single column with a 28px gap. Mobile captures show readable wrapping and no visible horizontal clipping.

The staff workspace uses compact expandable request rows instead of displaying every editor immediately. The customer quotation uses one 760px reading column with a white bordered panel, reducing competition between the price and explanatory content. Existing rounded-panel language remains: a 12px cart summary/request body and 16px quotation panel. Motion is limited to a brief 180ms entry and 140ms button feedback when reduced motion is not requested.

## Navigation and relocated detail

- Main navigation exposes Shop and My orders. More retains Staff workspace, Account access and demo Updates. Staff navigation still links quotation requests, orders/fulfilment and owner overview.
- The full demo banner becomes a one-line marker stating that payments and email are off. Demo reset remains available inside footer Demo tools, with its irreversible-reset explanation.
- Manual item entry and the explicitly labelled sample path move into Other ways to add an item. Retrieved listing details remain available during confirmation. Quantity, edit, remove and listing controls remain on cart rows; the summary still identifies listing prices as previews and promises a delivered naira quotation.
- Staff shipping rates move to the separate Shipping settings workspace tab in demo mode. Search/status filters remain above request rows. Expanding a row retains its next action, customer/delivery information, store link and applicable preparation, clarification, revision or decline controls.
- The quotation keeps the delivered total, every monetary breakdown row, exchange rate, expiry and available acceptance action visible. Request reference, item details, shipping calculation, quotation history and help use disclosures. Current revision explanations and price differences remain visible when applicable; decline, expired and accepted states retain their relevant notices. Customer replies remain accessible when information is requested.

These relocations simplify the first view through progressive disclosure. They do not remove the server-owned quotation snapshot, measurement confirmation requirement, price revision history or demo boundaries described in PRODUCT.md. This documentation inspection is source and visual evidence, not a new end-to-end behavior test.

## Review observations and limits

The inspected states support the intended hierarchy: one obvious intake action, one cart continuation, compact staff summaries and a readable quotation decision. On mobile, staff navigation wraps and request status badges use compact wrapping; no row is visibly cut off. Full price breakdown and expiry remain readable before acceptance on the approved quote.

The local Next.js development indicator appears in review captures and overlaps small parts of the footer/help/queue areas in some mobile images. It is development chrome, not a shipping design asset. The captures do not document expanded More, shipping settings or every disclosure/action; those locations were corroborated from implementation. No live payment, account delivery, remote store extraction or production route availability claim is made from these stills.

## Raster provenance and documentation boundary

No new shipping raster assets were introduced by this simplification or this documentation pass. Optional remote product imagery continues to come from the listing importer, with descriptive product alt text and hide-on-failure handling; importer-supplied imagery remains listing evidence. The eight JPG captures are local review evidence only.

`DESIGN.md` and `.impeccable/design.json` were already absent at inspection. That is pre-existing documentation drift, not permission to create a new visual world. The direction brief's generic finish line mentions DESIGN.md; the explicit scoped assignment instead preserves existing design artifacts and records this absence here. No global design file, application file, PRODUCT.md or other documentation was changed by this pass. Its only write is `.impeccable/briefs/simple-ui-documentation.md`.

Outcome: the focused surfaces are compatible with the observed incumbent BuyAm identity. This is a scoped compatibility conclusion, not a replacement design-system declaration.
