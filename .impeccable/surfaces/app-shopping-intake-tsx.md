---
version: 1
slug: "app-shopping-intake-tsx"
primary_target: "app/shopping-intake.tsx"
related_targets: ["app/components/site-header.tsx","app/quote-workspace.css","app/dark-theme.css","app/spend-theme.css","app/dashboard.css","app/faq/page.tsx","app/quote/[id]/page.tsx","app/layout.tsx"]
---

# SP3ND design adoption
Mode: Operate. User explicitly requests adopting SP3ND design fully, preserving BuyAm product truth. Reference inspected live at https://www.sp3nd.shop/shop on 17 October 2026. This supersedes the earlier green/mint approximation.
## Direction contract
THESIS: A neutral-black shopping interface with the same compact pill navigation, teal primary action and broad photographic import workbench as the pinned reference.
OWN-WORLD: #0e0e0e canvas, #141414 / #1b1b1b panels, #2b2b2b boundaries, off-white text, readable gray secondary type, #17c7ba teal. Self-hosted Inter reflects the explicit reference. Fine borders, 12px controls and compact pill navigation. Keep BuyAm identity.
STORY: Paste a store link, confirm the imported product, build the cart, request a naira quote, then review item details and wait feedback. Staff keep real work queues.
FIRST VIEWPORT: Header brand left, Shop/Quotes/Orders pill navigation center and Account action right. Original product mosaic spans the shop background; framed translucent-black intake anchors below it with short heading, store names and wide input plus teal action. Mobile stacks controls. Quote shows product before compact review feedback and FAQ; footer is a restrained single line of identity and real links. Shared neutral tokens reach cart, authentication, customer and staff workspaces.
FORM: User-pinned SP3ND reference, code-led implementation; no seed/lottery because the user has selected the form. Signature interaction is URL import into the working cart, not decoration. Existing timing/reduced-motion behavior stays intact.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
## Quality bar
Reference fidelity: neutral black, Inter, teal, pill nav and merchandise-led input composition visibly replace the old green theme. No fake wallet, rewards, extension, support or legal controls. Task completion: imported/manual/sample items, cart, delivery, quote acceptance and admin guards retain existing behavior. Responsive: desktop1440, phone390 and user width all readable without overflow. Product facts and wait status remain visible. Build/typecheck and isolated demo workflow pass. Evidence: screenshots of shop, quote and account at desktop/phone, with scoped independent finish review. Original asset source/prompt recorded.

## Finished scope and evidence — 17 October 2026

The implemented world uses shared neutral-black tokens, Inter at `public/fonts/inter.ttf` with its OFL license, teal actions, BUYAM package wordmarks, centered Shop/Quotes/Orders pills, Account and cart controls. The original illustrative `public/images/shop-mosaic.webp` and its exact-prompt/source sidecar replace the earlier shop backdrop. The shared footer has real FAQ/My quotes/My orders/Staff links; `/faq` was visited live. Account and staff surfaces inherit the visual system while retaining the approved workspace structure. Quotation preserves product before review and visible FAQ answers.

The independent finish report `/tmp/buyam-spend-finish.md` returned **SHIP** for the frozen source and these seven personally opened captures under `.impeccable/review/`:

- `spend-shop-desktop.jpg` — shop, 1440px.
- `spend-shop-mobile.jpg` — shop, 390px.
- `spend-shop-user-1280.jpg` — shop, 1280px.
- `spend-quote-desktop.jpg` — quotation, 1440px.
- `spend-quote-mobile.jpg` — quotation, 390px.
- `spend-account-desktop.jpg` — customer overview, 1440px.
- `spend-account-mobile.jpg` — customer overview, 390px.

No material visual fix remained. Mobile workspace navigation's horizontal-scroll discoverability is a nonblocking observation. The reviewer judged the written reference contract and current rendered evidence; this is not pixel-equivalence certification or a fresh side-by-side live-reference audit. Development tooling's circular badge is not product UI.

Parent validation: production build, typecheck and 66 unit tests passed. The isolated demo HTTP rerun passed in 15,556ms after the temporary approval-service usage block resolved. Browser sample → confirmation → cart → delivery worked without creating a quotation; the sample cart was cleaned through the UI. Public FAQ was visited, temporary browser tabs were closed and the viewport reset. The raster provenance scan reported zero missing shipping-asset sidecars. No new suppressions were added.

`DESIGN.md` now owns extracted normative tokens and `.impeccable/design.json` schema 2 carries matching metadata and self-contained component examples. This supersedes all earlier green/mint/Instrument Sans guidance. Review covers the seven named captures and frozen visual source only. Standalone FAQ, authentication, staff and all cart/error/loading states were not independently certified visually. There is no whole-app functional, keyboard or accessibility certification; motion was not observed by the reviewer. Production providers remain paused.
