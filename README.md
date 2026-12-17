# BabyNest storefront + operations dashboard

Next.js 14 (App Router) · Prisma · PostgreSQL (Supabase) · Tailwind. Mother brand **BabyNest**, with managed sub-brands (e.g. **Nestlya Digital**) inside one storefront.

## 1. Run it (5 steps)

```bash
npm install                      # installs every dependency and runs `prisma generate`
cp .env.example .env             # then edit .env (see below)
npm run db:push                  # creates the tables in your database
npm run db:seed                  # admin user, Nestlya Digital, categories, legal pages, hero slides
npm run dev                      # http://localhost:3000   (admin: /admin)
```
Optional demo catalogue + ~60 days of demo orders + a demo shipment (great for seeing charts): `npm run db:seed:demo`.
Default admin: `admin@babynest.test` / `ChangeMe123!` (change via `SEED_ADMIN_*` in `.env` before seeding, or in **Settings → Team & roles**).

### Connect Supabase
In Supabase → Project Settings → Database → Connection string:
- `DATABASE_URL` = **Transaction pooler** (port 6543) with `?pgbouncer=true&connection_limit=1` – used by the running app.
- `DIRECT_URL` = **Direct** or **Session pooler** (port 5432) – used by `prisma db push`.

> ⚠️ **Existing data:** this is a new schema built from scratch. `prisma db push` will try to make the database match it and can drop or alter tables that don't belong to it. Point it at a **new Supabase project** (recommended) or a separate Postgres schema (`...postgres?schema=babynest`), and migrate old customers/orders with a script. Never run it against a live database without a backup.

Local Postgres works too (`postgresql://postgres:postgres@localhost:5432/babynest` for both URLs).

### Image uploads
Admin uploads (products, variants, sub-brand logos, hero, banners, site logo) go to `./uploads` on the server and are served from `/api/files/...`. That is perfect for localhost or a VPS. On serverless hosting (Vercel) the disk is not persistent, so create a **public** Supabase Storage bucket called `uploads` and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` – uploads then go to Supabase automatically.

### Production
`npm run build && npm start`. Set `AUTH_SECRET` (long random string) and `NEXT_PUBLIC_SITE_URL` (your real https URL – used for payment-gateway callbacks).

## 2. Where things are

| Area | Admin path |
|---|---|
| Orders, **+ New order** (Messenger/phone/custom), timeline, courier booking | `/admin/orders` |
| Products & variants, sub-brands (logo upload), categories | `/admin/products`, `/admin/brands`, `/admin/categories` |
| Stock levels, manual adjustments, audit log | `/admin/stock` |
| Shipments + landed cost + profitability | `/admin/shipments` |
| Reports (today/week/month/last month/quarter/custom) + CSV/Excel export | `/admin/reports` |
| Hero slider, promo banners, homepage text/sections, legal pages | `/admin/content/*` |
| Store, **Payments**, **Couriers**, **Tracking & Google**, **Team & roles** | `/admin/settings/*` |

Logo: the repo ships a placeholder (`public/logo.svg`). Upload yours in **Settings → Store → logo** (or replace `public/logo.svg`/`src/app/icon.svg`). Re-theme by editing the colour scales in `tailwind.config.ts`.

## 3. Behaviour worth knowing
- **RBAC:** Admin = everything. Moderator/Staff get default permission sets that you can fine-tune per person (16 permissions: create orders, custom price/discount, verify payments, courier, cancel, stock adjust, shipments, reports, content, settings, users…). Enforced in pages, server actions, API routes and middleware.
- **Manual admin orders** are saved with `source = ADMIN` and never touch the Meta Pixel or CAPI (enforced in code in `lib/meta.ts`, and the Pixel provider is mounted only in the storefront layout).
- **Storefront tracking:** PageView, ViewContent, AddToCart, InitiateCheckout fire in the browser and, with the same `event_id`, server-side to CAPI (`/api/track`). Purchase fires in the browser on the thank-you page and server-side from the saved order using the order's `eventId`, so Meta de-duplicates. User data (email, phone in 880… format, first/last name, city, country, external id) is SHA-256 hashed server-side; `fbp`/`fbc`, IP and user agent are included.
- **bKash/Nagad (personal):** customer sees your number + instructions and submits TrxID (duplicates are rejected). Order = *payment verification pending*; a team member clicks **Payment received** in the order panel → paid + confirmed.
- **Stock** is deducted when an order is created and returned when it is cancelled/returned. Receiving a shipment adds stock and updates each variant's weighted-average cost (shipping + other costs are allocated across lines by value).
- **Reports:** revenue = order totals excluding cancelled/returned; gross profit = net sales (after discount, excl. delivery) − cost recorded on each order line. Dates use Bangladesh time.
- Prices are whole BDT (৳) integers.

## 4. Verification checklist (run once after setup)
1. `/admin` login → dashboard loads. Settings → Store: upload logo → header/footer update.
2. Products → Add product with 2 variants + drag-and-drop images → appears on `/shop` and the product page; select variant, add to cart.
3. Sub-brands → open **Nestlya Digital**, upload a logo, assign a product → shows on home brand strip, `/brand/nestlya-digital`, product badge.
4. Checkout (COD) → thank-you page; stock decreased (Stock → Audit log). Repeat with bKash after enabling it in Settings → Payments (enter your number) → order shows *Verify payment* → click **Payment received**.
5. Settings → Tracking: enter Pixel ID, CAPI token and a **test event code**, enable. Browse, add to cart, checkout → events (with matching event IDs, deduplicated) appear in Events Manager → Test events. Then create an order via **+ New order** → **no** Purchase event appears.
6. Orders → Book parcel with **Mock** → Sync status a few times → delivered.
7. Shipments → New shipment, add items, **Save & receive** → stock +, cost updated, profit shown.
8. Reports → pick *This quarter* and *Custom range* → Export CSV / Excel open correctly.
9. Content → edit a hero slide/banner/policy page → visible on the storefront. Visit `/privacy-policy`, `/terms-and-conditions`, `/cancellation-refund-policy`.
10. Team & roles → create a Staff user → log in as them: restricted menu; direct URLs to forbidden pages redirect.

## 5. Honest limits
- Built and statically checked (syntax, imports, helper logic) but **not executed against a live database or real third-party accounts** – please run the checklist above.
- Courier APIs (Steadfast, Pathao, RedX) and SSLCommerz are written from their public documentation; test with each provider's sandbox credentials first. **ePay** only stores credentials (no checkout adapter yet).
- Gateway/courier secrets are stored in the database (masked in the admin UI). Add login rate-limiting / a WAF before going live at scale.
- Legal pages are a solid starting template, not legal advice: have them reviewed for your business.
- `next build` does not block on type errors; run `npm run typecheck` to see them.
