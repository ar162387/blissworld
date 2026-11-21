# Connected commerce and future integrations

## Current boundaries

`src/data/store.ts` and `src/lib/commerce.ts` retain the frontend data contract. `src/lib/demo-store.ts` owns Zustand state; `src/lib/remote.ts` is the HTTP adapter; `src/server/supabase.ts` is the private database/auth adapter; `src/lib/media.ts` and `src/server/cloudinary.ts` handle media. Supabase and Cloudinary secrets are server-only. The project-specific credentials are used without changing unrelated global CLI/MCP accounts.

The public `/api/store` snapshot excludes draft/archived catalogue entries and all orders/customer details. `/api/admin/*` checks the Supabase user and the private `md_admins` membership table. Sessions use HttpOnly, SameSite cookies; mutations require the same origin. Login, checkout and upload signing have database-backed rate limits. Every `md_*` table has RLS enabled and direct anon/authenticated grants revoked. Private RPC execution is granted only to the server's service role.

## Storage model

| Tables                                         | Purpose                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| `md_settings`                                  | Store settings and shared revision                                              |
| `md_categories`, `md_products`                 | Stable route IDs and frontend-compatible content                                |
| `md_variants`                                  | Exact combinations, SKU, enabled state, stock and gallery |
| `md_discounts`, `md_discount_products`         | Store-wide, category and selected-product offers                                            |
| `md_orders`, `md_order_items`                  | Idempotent order identity and immutable line snapshots                          |
| `md_media`                                     | Managed Cloudinary assets eligible for cleanup                                  |
| `md_inventory_movements`                       | Append-only stock-change ledger                                                 |
| `md_channel_listings`                          | Future eBay/Shopify listing-to-variation mappings                               |
| `md_outbox`                                    | Durable inventory/catalogue events and media-deletion jobs                      |
| `md_payment_events`                            | Future unique payment-provider webhook IDs                                      |
| `md_admins`, `md_rate_limits`, `md_migrations` | Owner access, throttling and applied-schema ledger                              |

Migrations in `supabase/migrations` were created with Supabase CLI and applied to the intended project using its Management API because the connected MCP/CLI account targets a different project. `md_migrations` records these applications. Reconcile these entries with Supabase CLI migration history before using `supabase db push` on this already-provisioned project; do not blindly re-seed it.

## Pricing, stock and concurrent changes

The product stores one base price in integer pence for all its variations. The frontend `unitPrice` and database `md_price` use the lowest applicable offer, with a floor of zero. Percentage discounts round to integer pence. A quick product discount covers every variation and competes with other applicable offers without stacking.

Catalogue saves, order placement and cancellation acquire the same settings-row lock. Saves require the expected revision. Product editors retain the revision from when editing began, so a later stock change cannot be overwritten by a stale editor. The database validates stock, public/enabled status, each quoted unit price and the total before creating an order. A unique checkout request ID ensures retrying cannot create a second order or decrement stock twice. Cancellation restores stock only when transitioning from a non-cancelled order; cancelled orders cannot be reopened. Variations referenced by active orders must be disabled, not deleted.

Only the bag is browser-local. Local storage failure leaves the current bag usable for that visit and reports a notice. Initial connection failure shows an error without exposing sample stock. Polling provides cross-device freshness, while checkout validation remains authoritative.

## Media lifecycle

The browser validates JPEG/PNG/WebP, accepts up to 15 MB, resizes to at most 1400 px and compresses to WebP before transfer. Owner-only signed uploads constrain the public ID to this store's namespace, overwrite=false and incoming WebP/quality/size transformations. Completion is verified using Cloudinary's private API before registration. Delivery URLs use `f_auto,q_auto` and a width limit.

Saving a catalogue change atomically queues cleanup for previously referenced managed assets that now have no catalogue references. Cleanup checks the latest catalogue again, deletes originals with CDN invalidation, and retries failures from the durable outbox on owner activity. Shared photographs survive until their last catalogue reference is removed. Static source files in the repository are not deleted. Uploads abandoned before any saved catalogue reference are not currently garbage-collected; a scheduled age-based orphan sweep can be added separately. Order snapshots retain the original image URL; if that asset is deleted later, its historical thumbnail may no longer load.

## eBay and Shopify: planned, not connected

Use Supabase as the single stock authority. Map each external listing/variant to a stable `(product_id, variant_id)` in `md_channel_listings`; do not match stock by display name or colour alone. Keep marketplace order/event IDs unique and route imported orders through a common transactional stock service. Preserve the source platform on each order.

A future background worker should consume `inventory.changed` and `catalogue.changed` outbox events, read the latest authoritative stock/content, update each channel, and record retries/sync health. Use provider-specific idempotency keys, signed webhooks, loop prevention, dead-letter alerts and reconciliation jobs. Publish absolute latest stock rather than replaying stale quantities. Marketplace order ingestion and product deletion/unlisting need dedicated adapters and tests before activation. Outbox rows are a foundation; no marketplace is currently receiving updates.

## Stripe: planned, not connected

No payment is collected today. Payment status and unique Stripe session/payment-intent columns are reserved in `md_orders`; provider webhook IDs have a unique key in `md_payment_events`.

Before activation, add a separate pending-checkout/reservation lifecycle with an expiry, create Checkout Sessions server-side from verified GBP prices, verify Stripe webhook signatures, and fulfill only after a paid event. Process webhook events once in a transaction; release expired/failed reservations once; define cancellation versus refund/restock rules. Keep payment state separate from fulfillment state. The existing unpaid order-request action must be replaced explicitly when Stripe goes live.

## Verification performed

Pure tests cover irregular combinations, discount overlap/rounding, shared cart quantities, stock reconciliation, persistence failure and local order transitions. Database assertions run in a rollback transaction and cover real RPC order creation, duplicate requests, cancellation twice, rejected overselling/price mismatch, RLS/private grants, revision conflicts and durable shared-media cleanup. Local browser checks covered all seven workspace tabs, signed photo upload, replacement/deletion cleanup, owner login/password change and dialog behavior. Vercel production credentials are stored as environment variables; management tokens and owner passwords are not deployed.
