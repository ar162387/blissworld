# Blissworld

A local, frontend-only Next.js catalogue built around an interactive opening book. Uses TypeScript, Tailwind CSS and GSAP. The current commerce experience is a browser-local frontend demo, with no connected database, payment, authentication, or contact submission service.

## Run

With Node.js 22.13+ and pnpm installed:

```sh
pnpm install
pnpm dev
```

Open http://127.0.0.1:3000. Production: `pnpm build`, then `pnpm start`. Type checks: `pnpm typecheck`. Asset/data checks: `pnpm test:catalogue`. To also check the running routes: `pnpm test:catalogue --url http://127.0.0.1:3000`.

The initial setup used the desktop app’s bundled Node and pnpm. On macOS, the included `Start Blissworld.command` launcher uses an installed Node.js or the desktop app’s bundled runtime when available.

## Catalogue and branding

- `src/data/catalogue.ts` holds the five categories and 19 products. It separates supplied photographs from generated concepts and supports optional variants.
- The repository includes all photographs needed to run the website. Optimised WebP copies of the supplied collections and faithful single-product crops are in `public/images/originals`. Original JPEG files remain in the source workspace.
- `public/images/editorial` contains generated promotional compositions. Concept items and editorials are visibly labelled. These are not confirmed inventory.
- The official logo is preserved as a WebP copy, with a cropped monogram for compact navigation use. Generated promotional marks are interpretations of that supplied identity; the original remains the source of truth.
- GBP prices and discounts are illustrative and editable. The store identifies unconfirmed pricing until the owner confirms it in the catalogue editor. No stock, material specifications or company history were invented.

See `ASSETS.md` for source-to-output mapping.

## Interaction

The homepage starts with a mood-board grid of category cards, not individual product cards. Clicking a card opens that category’s product results and fills the search field with its name. The featured-product slideshow remains below the category grid.

The search bar has no category dropdown. On the homepage there is no category navigation row. Results pages show a category row under the search bar; both remain fixed at the top as the visitor scrolls. Category links update the search text and results together. The results use a Pinterest-style masonry layout and a left sidebar containing sorting, price ranges and an offers-only toggle. On mobile, these controls open from a compact panel. Price, offers and sorting remain in the URL across refreshes. Submitting a new search searches the full catalogue. Text uses a 16px minimum across storefront and studio styles.

The catalogue combines category filters, name/colour search, offer filtering, price sorting and A–Z/Z–A sorting. Filter selections are kept in the URL, survive refresh and stay in place when switching collections. Clear filters keeps the current collection selected. Each relevant collection has a separate, labelled editorial section for branded concepts. Product pages include original collection views when available. Product pages select exact attribute combinations and share quantities with the cart drawer through Zustand. `/enquiry` now redirects to the catalogue. `/checkout` creates browser-local demo orders without collecting payment.

## Editorial concepts

Generated concepts remain visibly labelled and cannot be added to the cart. Demo prices, stock and sample orders are illustrative; they are not confirmed live inventory.

## Reference

The supplied 17.625-second reel was inspected using extracted frames, including the website sequence around 3–8 seconds. Its key visual references are a dark tabletop, centred closed book, wide open spreads, and a sheet lifting and bending across the spine. These are recreated with Blissworld’s ivory, gold and dark brown identity and product imagery; the written brief supplies the catalogue structure.

## Owner workspace and commerce demo

Open `/studio` directly. The responsive workspace includes Dashboard, Products, Categories, Inventory, Discounts, Orders and Settings. There is no login in this frontend demo.

- Create and reorder categories; archive collections or reassign their products before deleting.
- Create, duplicate, publish, draft or archive products. Upload multiple photographs, reorder them to set a cover, and optionally override the gallery for a specific variation.
- Define arbitrary attributes (Colour, Size, Material, Fit, etc.). Generate combinations or add individual rows; remove combinations you do not sell. Each exact combination has its own stable ID, SKU, price, optional sale price, enabled state and stock count. Generating combinations preserves matching rows.
- Apply percentage or fixed-GBP offers to a category or selected products. The lowest applicable price wins without stacking. Prices use integer pence throughout storefront filters, cards, product pages, cart and checkout.
- The product quantity control displays the quantity actually in the cart for the selected variation. The cart clamps quantities to stock and reconciles removed, archived, disabled or unavailable items.
- Demo checkout snapshots line items, reduces stock once and clears the cart. Cancelling a local demo order restores its stock once; cancelled orders cannot be reopened. Sample orders do not consume or restore inventory. Variations used by existing local orders must be disabled instead of removed until the order is cancelled.
- The dashboard includes date filters, revenue, order count, average order value, units, category revenue, best sellers, recent orders and low-stock alerts. Sample orders and stock are clearly labelled.
- Settings control the storefront name, description, GBP delivery fee, optional free-delivery threshold and low-stock threshold. Export and restore a complete JSON backup including uploaded media, or reset the demo.

Structured data is versioned under `blissworld.demo.v2` in localStorage. Uploaded image blobs are resized to at most 1400 pixels and stored in IndexedDB (`blissworld.media`), with stable media IDs in catalogue and order records. Object URLs are rebuilt after refresh. Changes are shared between tabs on the same origin. Storage failures are surfaced without replacing the last saved catalogue. Data is local to this browser/origin and is not shared across devices.

`src/lib/commerce.ts` contains the commerce model and pure price, availability and cart calculations. `src/lib/demo-store.ts` owns Zustand actions and the catalogue persistence adapter; `src/lib/media.ts` is the media adapter. These are the integration boundaries for Supabase and Cloudinary later. The old server catalogue/session endpoints remain dormant and are not called by the storefront or admin. Locally created product/category URLs resolve after browser hydration, so missing records use a client-side unavailable state rather than server 404s.

Checks: `pnpm typecheck`, `pnpm test:catalogue`, `pnpm test:store`, `pnpm test:commerce`, and `pnpm build`. `pnpm test:catalogue --url http://127.0.0.1:3000` also checks running route shells, including local-only product/category URLs.
