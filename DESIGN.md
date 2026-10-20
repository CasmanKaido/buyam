---
name: BuyAm
description: Neutral-black assisted shopping with Inter, teal actions and an original product mosaic.
colors:
  accent: "#17c7ba"
  accent-hover: "#41d5ca"
  on-accent: "#042b28"
  canvas: "#0e0e0e"
  panel: "#141414"
  panel-raised: "#1b1b1b"
  field: "#101010"
  ink: "#f5f5f5"
  muted: "#ababab"
  line: "#2b2b2b"
  warning-bg: "#302a1b"
  warning: "#f0d38d"
  error: "#ffb4a8"
typography:
  headline:
    fontFamily: "Inter, sans-serif"
    fontSize: "36px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Inter, sans-serif"
    fontSize: "20px"
    fontWeight: 600
  body:
    fontFamily: "Inter, sans-serif"
    lineHeight: 1.6
  label:
    fontFamily: "Inter, sans-serif"
    fontSize: "13px"
    fontWeight: 500
  quote-product-title:
    fontFamily: "Inter, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-.02em"
  dashboard-brand:
    fontFamily: "Inter, sans-serif"
    fontSize: "25px"
    fontWeight: 800
    letterSpacing: "-.035em"
  dashboard-heading:
    fontFamily: "Inter, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-.03em"
  dashboard-heading-mobile:
    fontFamily: "Inter, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-.03em"
  dashboard-section:
    fontFamily: "Inter, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.4
  dashboard-item:
    fontFamily: "Inter, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.5
  dashboard-body:
    fontFamily: "Inter, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  dashboard-metadata:
    fontFamily: "Inter, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  dashboard-priority-count:
    fontFamily: "Inter, sans-serif"
    fontSize: "44px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-.03em"
  dashboard-summary-count:
    fontFamily: "Inter, sans-serif"
    fontSize: "30px"
    fontWeight: 600
  dashboard-queue-count:
    fontFamily: "Inter, sans-serif"
    fontSize: "24px"
    fontWeight: 600
  dashboard-request-count:
    fontFamily: "Inter, sans-serif"
    fontSize: "32px"
    fontWeight: 600
  dashboard-rate:
    fontFamily: "Inter, sans-serif"
    fontSize: "36px"
    fontWeight: 600
    letterSpacing: "-.03em"
rounded:
  field: "#101010"
  action: "12px"
  link-field: "12px"
  panel-compact: "12px"
  panel: "#141414"
  badge: "20px"
  workbench: "20px"
  pill: "999px"
  dashboard-panel: "16px"
spacing:
  tight: "8px"
  control: "12px"
  inline: "16px"
  compact: "20px"
  panel: "#141414"
  workbench: "32px"
  columns: "40px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.action}"
    padding: "15px 22px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.on-accent}"
  button-text:
    textColor: "{colors.accent}"
    padding: "8px 0"
  field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "13px"
  workbench:
    backgroundColor: "#0e0e0ee8"
    textColor: "{colors.ink}"
    rounded: "{rounded.workbench}"
    padding: "24px"
  summary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel-compact}"
    padding: "24px"
  dashboard-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dashboard-panel}"
    padding: "24px"
  dashboard-nav-active:
    backgroundColor: "#242424"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel-compact}"
    padding: "12px 14px"
  dashboard-count-filter:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "22px 24px"
  badge:
    backgroundColor: "#183936"
    textColor: "#b3eee8"
    rounded: "{rounded.badge}"
    padding: "7px 12px"
---

# Design System: BuyAm

## Overview

**Creative North Star: "The SP3ND Shopping Workbench"**

The user explicitly requested full adoption of the pinned live SP3ND `/shop` visual direction on 17 October 2026. BuyAm uses neutral black surfaces, self-hosted Inter, teal actions, a package wordmark, compact pill navigation and an original merchandise mosaic around a broad import workbench. BuyAm's own shopping, quotation and operational product facts govern the content.

This refreshed document supersedes the former green-charcoal/mint and Instrument Sans system, including earlier historical sections and captures. Token frontmatter is normative. Implementation precedence is `app/styles.css`, `app/dark-theme.css`, `app/dashboard.css`, `app/quote-workspace.css`, then `app/spend-theme.css`; the last file owns the reference-led overrides. Existing workspace structure remains intact.

**Key Characteristics:**
- Neutral black layers and fine gray boundaries.
- Inter, compact operational hierarchy and teal next actions.
- Original illustrative merchandise photography around the shopping intake.
- Product details before review feedback; honest demo and cost boundaries.

## Colors

The primary accent is Shopping Teal (`accent`), with `accent-hover` for feedback and `on-accent` for legible action text. Canvas, panel, raised panel and field use neutral black rather than green-tinted backgrounds. Ink and muted gray provide the reading hierarchy; line supplies quiet boundaries. The frontmatter records exact values.

Warning ochre and coral error are semantic feedback. Status badges use a subdued teal fill (`#183936`) and pale teal text (`#b3eee8`). Product-image wells may remain white to preserve listing detail. Selected dashboard routes use `#242424` with off-white text and a teal icon; selected queue tabs use `#142421` with teal text and border.

**The Next Action Rule.** Teal identifies actions, focus and meaningful selection; product imagery supplies visual richness.

## Typography

**Display and Body Font:** Inter, sans-serif fallback. Variable font at `public/fonts/inter.ttf`, with the adjacent OFL license. The BUYAM wordmark uses an italic treatment, weight 800 and a package icon. No second body or decorative face is required.

The shopping headline is 36px/1.2, weight 700, becoming 30px at 1100px and 28px at 700px. Quote page headings are 28px/1.3, becoming 24px on phones. Product titles are 20px/1.5, becoming 18px. Review headings remain subordinate at 18px. Dashboard roles in frontmatter retain the established workspace hierarchy; the dashboard brand is 25px across breakpoints. Prices, counts and the review clock use tabular numerals where implemented.

Body copy remains readable at compact 13–16px sizes. The base body line height is 1.6; dashboard supporting text uses 14px and metadata 12px. Footer descriptions and demo context use 11px. These small contextual roles must not replace product facts or decision text.

## Layout

The shared page frame has a 1320px maximum. The desktop header uses three columns: BUYAM left, the Shop/Quotes/Orders navigation centered, and Account plus cart right. Its minimum height is 88px with 18px 32px padding. At 700px, navigation occupies a centered second row and header padding becomes 12px 20px.

The shopping frame is capped at 1240px. Its first workbench begins after 278px of image space; the full-viewport mosaic is 660px high with a bottom mask. The workbench has 24px padding, and its inner heading band 28px. A wide URL field and teal action share a row; both reach 64px height. At 700px, the top space becomes 150px, the mosaic 560px high, workbench padding 16px, and field/action stack with a 12px gap; field height is 56px and action at least 52px. The populated cart preserves its 1.7:1 content/summary grid and 40px gap before stacking on phones.

Quotation uses an 880px reading column. Product panels precede the review band. Product thumbnails contain the listing image at 128px desktop and 80px mobile. Visible FAQ answers use a heading/answer grid of 1:2 with a 40px gap, stacking at 700px with a 24px gap. Required product facts, shipping calculation and decision context stay visible.

Customer and staff workspaces keep their existing rail, compact topbar, grouped record summaries and separate full worklists. Desktop rail width is 210px, reducing to 184px at the 1180px intermediate breakpoint. Main workspace content is capped at 1360px. At 700px, the rail becomes a horizontally scrolling icon/text strip, the duplicate topbar hides, demo role access stays beside the brand, tables stack into labelled rows, and content uses 24px 16px 36px padding. Preserve real records and configured rates.

The footer is compact: brand and description, real FAQ/My quotes/My orders/Staff links and a separate Demo tools disclosure. A public `/faq` route supplies actual destination content. Do not add placeholder support, wallet, legal or reward links.

## Elevation & Depth

Depth comes from neutral tone, fine borders and the merchandise image. Ordinary panels and menus have no shadow. The intake uses `#0e0e0ee8` and a 12px backdrop blur; its inner heading band uses `#141414c9`. Image opacity is .46 on desktop and .38 on phones, with responsive crop and a bottom mask. Borders and opaque controls preserve legibility.

Motion remains the existing reduced-motion-aware vocabulary: a 340ms cubic-bezier(.16,1,.3,1) workbench arrival, 160ms ease-out color feedback and a 1s linear review spinner only during an active estimate. Overdue and disconnected reviews use a static clock. Reduced motion retains the text, saved timing and static indicator.

## Shapes

Controls use 12px action corners and 10px general field corners. The URL field has 12px corners. The intake has 20px corners on desktop and 16px on phones; its heading band is 12px. Dashboard and product panels use 16px corners, the review band 12px. Header navigation, Account and cart use capsule geometry. Keep listing thumbnails contained rather than cropping identifying detail.

## Components

### Buttons and fields

Primary buttons use teal with deep teal text, semibold weight and 12px corners. Hover uses the lighter teal. General padding remains 15px 22px. Secondary text actions are transparent and teal, becoming off-white on hover. Disabled controls are subdued and use the disabled cursor. Keyboard focus retains a visible 3px teal outline with 3px offset; the URL wrapper uses a 2px translucent teal focus outline and teal border. Inputs are inset neutral black with gray boundaries and muted placeholders.

### Header and workspace navigation

The package icon and italic BUYAM wordmark anchor the shared header. Shop/Quotes/Orders sit in a `#111111` pill with fine border; the current route uses `#202020` and off-white text. Account is a teal capsule; cart is an outlined circular action. Workspace route selection stays neutral with a teal icon. Navigation exposes the actual current route and supports keyboard focus; mobile workspace links scroll horizontally. At700px and below, the shared brand, primary navigation, Account/cart actions, alternate-entry disclosure and dashboard brand/primary shopping action provide at least44px-high hit areas. At380px and below, header side padding reduces to16px and the column gap to8px so these targets fit320px screens. Desktop sizing stays unchanged.

### Panels, badges and record filters

Use neutral panels with fine boundaries and restrained padding. Compact cart and record rows use dividers rather than repeated floating containers. Dashboard modules use 24px padding, or 22px 20px on phones. Count filters represent actual records and apply their named filter. Status badges retain visible text; color alone does not identify state.

### Quotation and review

**The Product Before Review Rule.** The user's correction is durable: show the product and its facts first, then smaller review feedback directly underneath. Review may have its own bordered neutral band, but must not displace the product. Keep full names, options, source price, listing measurements, saved arithmetic, exchange rate and expiry visible. Acceptance states explain the saved total and acceptance boundary next to the action.

The saved review estimate survives refresh. Active estimates show the remaining time; overdue reviews remain pending with honest explanation, return-later guidance, Check for updates and the last successful check. Do not imply approval, invent a support channel or promise notifications. Three visible FAQ answers follow the quotation content.

### Illustrative product mosaic

`public/images/shop-mosaic.webp` is an original generated illustrative asset, not inventory. Its adjacent `.webp.json` preserves source, creation date, exact prompt and conversion details. The earlier `shop-products.webp` backdrop is superseded for this surface. Real imported thumbnails retain source, allowlisting and fallback behavior; confirmed thumbnails persist in the cart. Provenance scanning reported zero missing raster sidecars for shipping assets.

## Do's and Don'ts

### Do:

- **Do** use neutral black, Inter and teal consistently across shopping, cart, authentication, quotations and workspaces.
- **Do** preserve the user's product-before-review order and visible FAQ answers.
- **Do** retain real navigation destinations, meaningful record counts, readable focus and responsive stacking.
- **Do** preserve demo labels, unknown costs, server-owned amounts and original-image provenance.

### Don't:

- **Don't** restore the superseded green/mint/Instrument Sans approximation or the rejected sparse light interface.
- **Don't** present generated merchandise as catalogue inventory, offers or prices.
- **Don't** imply connected payments, real purchases, shipping or email delivery in demo mode.
- **Don't** hide required quotation facts, invent dashboard analytics or add continuous decorative motion.

Current scoped finish evidence (17 October 2026): the independent reviewer returned SHIP for seven opened shop, quotation and account captures at 1440px/390px plus shop at 1280px, recorded in the shopping surface brief. No material visual fix remained; mobile workspace navigation's scroll affordance is a nonblocking observation. Build, typecheck, 66 unit tests and the isolated demo HTTP workflow passed. Browser sample confirmation → cart → delivery succeeded without creating a quotation. This is scoped visual/workflow evidence, not whole-app functional or accessibility certification. Production provider integrations remain paused.
