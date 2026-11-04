# MarvDeluxe

A Next.js storefront and owner workspace using the supplied gold MD identity, ivory, burgundy and gold. Supabase holds the shared catalogue, exact variations, stock and orders. Cloudinary stores optimized photographs. Zustand keeps the shopping bag synchronized across the product page and cart drawer.

## Run

Use Node 22.13+ and pnpm:

```sh
pnpm install
cp .env.example .env.local
# Fill in the credentials locally; never commit them.
pnpm dev
```

Open http://127.0.0.1:3000. The owner workspace is `/studio`. Without server credentials, the app runs the browser-local demo with sample stock/orders and IndexedDB media. A configured database connection failure never silently switches the store back to sample inventory.

## Connected owner workspace

The workspace requires a confirmed Supabase owner account listed in `md_admins`. The initial owner is `owner@marvdeluxe.com`; the private, ignored `.env.owner-access` file holds the temporary password. Change it under Settings → Owner security. The account is already confirmed, so no confirmation email is required. No password or secret key is included in the browser bundle or repository.

- Dashboard, Products, Categories, Inventory, Discounts, Orders and Settings work against the shared store.
- Product, category, discount and order editors use accessible overlay dialogs. Products and Inventory include category filters, variant/SKU search and direct discount shortcuts.
- Exact combinations have stable IDs, SKU, independent price, stock, enabled status and optional galleries. Generate combinations or add/remove individual rows, including red S/M/L and green L only. Existing URLs and variation aliases are retained.
- Percentage and fixed-GBP discounts can target a category or selected products. The lowest valid price wins without stacking; all amounts use integer pence.
- Uploads are resized and compressed before transfer, transformed to WebP on upload, and delivered with Cloudinary automatic format/quality. Saved image replacement and product/category deletion queue deletion of now-unused managed images. Shared image references are retained; failed deletions retry on owner reads/saves.
- The bag remains in this browser; catalogue, settings, stock and orders are shared. Focus and 15-second refreshes reconcile stock. The server checks prices and stock again when placing an order.
- Checkout currently records an **unpaid order request**. It collects no card details or payment. Idempotent transactions prevent double stock reduction; cancellation restores stock once.
- Connected catalogue exports are available. Demo reset/restore are disabled for the live store to prevent accidental replacement of orders and stock.

The initial connected import uses existing physical product photographs and zero confirmed stock. No sample sales were imported. Set actual prices and stock before selling. Generated editorial concepts are labelled and remain non-purchasable.

## Verification

```sh
pnpm typecheck
pnpm test:catalogue
pnpm test:store
pnpm test:commerce
pnpm test:connections
pnpm test:backend
pnpm build
```

`test:connections` uses `.env.local` and reports connection status without logging credentials. `test:backend` uses the target project's management token to run database assertions inside a rolled-back transaction. It never retains its temporary orders, inventory changes or media records. Optional local route checks: `pnpm test:catalogue --url http://127.0.0.1:3000`.

[Backend architecture and future integrations](docs/COMMERCE_BACKEND.md) · [Brand assets and image prompts](docs/BRAND_ASSETS.md) · [Original photograph mapping](ASSETS.md)
