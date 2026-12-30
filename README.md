# Aurvans Perfumes — Admin Dashboard

A separate, premium admin workspace for **Aurvans Perfumes** (Aurevan Fragrance). It shares the existing Supabase project (`lixqkoclylweybnhiycq`) and database with the customer storefront in `E:\Personal doc\aurvans-perfumes`, so catalogue, promotion and order changes are reflected on both apps.

The dashboard is a standalone Vite + React application. It is **not** mounted inside the customer website and there is no `/admin` route on the storefront.

---

## 1. Features

| Area | What it does |
| --- | --- |
| **Authentication** | Supabase email/password sign-in, persistent session (`localStorage` key `aurvans_admin_session`), protected routes, sign-out. Access is granted only when `user.app_metadata.role === 'admin'`; non-admin accounts are signed out and rejected. |
| **Dashboard** | Order metrics (total, pending, confirmed, delivered), catalogue health, revenue and order charts (Recharts), recent orders, best-selling products and recent activity. |
| **Orders** | Status tabs with counts, search (order number, customer, email, phone), from/to date filters, detail drawer + full detail page. **Confirm order**, **Mark delivered**, **Cancel order** and **Resend new-order email**. Changing status saves first, then calls the `order-email` Edge Function; if email fails the new status is kept and the UI shows a friendly "Customer emails are not set up yet…" toast instead of raw technical errors. |
| **Products** | List with search/category/visibility/stock filters, low-stock indicators, active/hidden toggle, delete with confirmation, safe-delete protection for products referenced by orders, add/edit forms with validation, image upload or URL, gallery images and live preview. |
| **Promotions** | CRUD for hero / mid-page / popup banners, placement previews, call-to-action, desktop + optional mobile image, sort order, start/end scheduling, active/paused toggle and live/scheduled/paused status badges. |
| **Customers** | Customer list with search, order count, lifetime spend and last order; profile page with contact details, saved address and order history. Uses `customer_profiles` and `orders` only — no auth users/passwords/secrets are exposed. |
| **Settings** | Friendly account card (access level, last sign-in, session status), store connection status, and one-click connection health checks for Catalogue, Orders, Promotions, Customer profiles and Image storage. All labels and messages are plain-language — no table names, keys, buckets, function names, migration names or environment terms are rendered in the UI. |
| **Caching & live sync** | Admin pages use a short-lived tab-scoped cache (`sessionStorage`) with stale-while-revalidate, request deduplication and Realtime invalidation; the storefront caches products/promotions in `localStorage` with the same strategy. Both apps subscribe to Realtime changes and refresh gently on focus/visibility. See §8. |
| **Responsive layout** | Phone, tablet and desktop layouts: off-canvas sidebar with topbar menu trigger below 1024 px, stacked cards/grids, viewport-centred confirm modals (ported to `<body>`), full-width drawers with sticky headers/footers, and touch-friendly card lists for Products and Orders below 1024 px. Tables scroll horizontally where still used, and no page overflows horizontally down to 360 px wide. |

Design: white / ivory / charcoal with champagne-gold accents, Cormorant Garamond display type + DM Sans, custom CSS component layer with Tailwind CSS v4 utilities.

### Storefront integration (separate app)

- The customer storefront lives in `E:\Personal doc\aurvans-perfumes` (Vite + React, port 5177) and shares the same Supabase project.
- **Promotions** created in this dashboard render in three placements on the storefront: **hero** (after the service ribbon, before the collection ribbon), **mid-page** (after "Coming soon", before the brand-story section) and **popup** (opens ~1.8 s after load, once per browser session). An optional mobile image is served via `<picture>` below 640 px.
- **Storefront mobile hero** is an integrated full-bleed cover panel with the copy and index anchored to the bottom; the **brand-story** section uses an 84 px monogram column with the copy beside it and a full-width photo underneath. Both were reworked for 360–430 px phones without horizontal overflow.
- **Products** added in the admin appear on the storefront immediately (Realtime + cache invalidation, no reload). The product form separately controls homepage **Featured** and **New arrival** placement; category tiles open their own `/collections/:slug` pages.
- **Orders** placed by signed-in customers through the storefront bag/checkout arrive in the admin Orders page and Dashboard in real time; customer emails can be confirmed/delivered from the admin.

---

## 2. Tech stack

- React 19, Vite 8, JavaScript (JSX)
- Tailwind CSS v4 (`@tailwindcss/vite`) plus a small component stylesheet (`src/index.css`)
- React Router 7, Supabase JS Client 2, Lucide React, Recharts
- Tested locally with Node `v24.11.0` / npm `11.6.1`

---

## 3. Project structure

```
aurvans-admin/
├─ public/images/                # favicon + logo
├─ src/
│  ├─ components/
│  │  ├─ common/                 # ConfirmDialog, Drawer, ImageUploader, PageHeader, ProtectedRoute,
│  │  │                          # StatCard, StateBlocks, StatusBadge, ToastProvider
│  │  ├─ dashboard/              # SalesChart, OrderStatusChart
│  │  ├─ layout/                 # AdminLayout, Sidebar, Topbar
│  │  ├─ orders/                 # OrderDetailPanel, OrderStatusActions
│  │  ├─ products/               # ProductForm
│  │  └─ promotions/             # PromotionForm
│  ├─ hooks/useRealtimeRefresh.js  # Realtime subscription + cache invalidation + focus callback
│  ├─ lib/                       # auth, cache, customers, dashboard, orders, products, promotions, storage, supabase
│  ├─ pages/                     # Login, Dashboard, Orders, OrderDetails, Products,
│  │                             # AddProduct, EditProduct, Promotions, Customers, CustomerDetails, Settings
│  ├─ utils/format.js            # formatters, status metadata, resolveMediaUrl
│  ├─ App.jsx                    # lazy routes + Suspense
│  ├─ main.jsx
│  └─ index.css
├─ supabase/
│  ├─ schema.sql                 # complete idempotent schema snapshot for a fresh project
│  ├─ migrations/
│  │  ├─ 202612180001_admin_dashboard_access.sql
│  │  ├─ 202612180002_media_storage_bucket.sql
│  │  └─ 202612180003_skip_admin_customer_profiles.sql
│  └─ README.md                  # SQL execution + manual Supabase steps
├─ .env.example                  # template (safe to commit)
├─ .env.local                    # your local values (gitignored)
├─ vercel.json                   # SPA rewrite to /index.html + immutable /assets caching
├─ vite.config.js                # dev port 5180, host 0.0.0.0
└─ package.json
```

Routes: `/login`, `/dashboard`, `/orders`, `/orders/:id`, `/products`, `/products/new`, `/products/:id/edit`, `/promotions`, `/customers`, `/customers/:id`, `/settings`. Unknown paths redirect to `/dashboard` (protected) or `/login`.

---

## 4. Environment variables

Create `.env.local` (already present on this machine; copy from `.env.example`):

```dotenv
VITE_SUPABASE_URL=https://lixqkoclylweybnhiycq.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable / anon key for the project>
VITE_STOREFRONT_URL=http://localhost:5177
```

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Shared Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Supabase **publishable/anon** key. For this project it is the `sb_publishable_...` key (also present in `.env.local` and the storefront's `src/lib/supabase.js`). **Never** put the `service_role` key here. |
| `VITE_STOREFRONT_URL` | Customer site URL used for the "Storefront / Open storefront" links **and** to resolve legacy root-relative media paths such as `/images/products/flora.jpeg` (the files live in the storefront's `public/` folder). Set this to the deployed storefront URL for production builds. |

Vite exposes `VITE_*` variables to the browser — this app only ever holds the public key.

---

## 5. Run locally

```powershell
cd "E:\Personal doc\aurvans-admin"
npm install
npm run dev        # http://localhost:5180
```

Production build and local preview:

```powershell
npm run build
npm run preview
```

> The storefront should be running at `http://localhost:5177` (`pnpm dev` in `E:\Personal doc\aurvans-perfumes`) so the legacy `/images/...` product paths resolve and "View storefront" works. The storefront's `vite.config.js` pins its dev server to `host: '0.0.0.0'`, `port: 5177` (it previously defaulted to port 5173, which broke legacy `/images/...` media previews).

### Deploy the dashboard to Vercel

The dashboard is a standalone repository and deploys as its own Vercel project:

1. Import the repository (`aurvan-perfumes-dashboard`) in Vercel. Framework preset: **Vite**; build command `npm run build`; output directory `dist`.
2. Add environment variables in **Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL` = `https://lixqkoclylweybnhiycq.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = the project's publishable/anon key (never a service-role key)
   - `VITE_STOREFRONT_URL` = the deployed storefront URL (used for "View storefront" links and legacy `/images/...` paths)
3. `vercel.json` (included) rewrites every route to `/index.html` so React Router deep links such as `/orders` and `/products/:id/edit` work on refresh, sets `Cache-Control: public, max-age=31536000, immutable` on `/assets/*`, `max-age=86400` on `/images/*`, and `no-cache` on `/index.html`.
4. Redeploy after changing environment variables. Access control stays in Supabase Auth + RLS — the static frontend is safe to host publicly.
5. On the storefront deployment, set its Supabase env values and ensure its Vercel project serves `/images/...` from `public/`; API/Realtime access is already scoped by RLS.

---

## 6. Supabase setup (existing project)

> **Status on the live project (`lixqkoclylweybnhiycq`):** all three migrations in `supabase/migrations/` have already been applied and verified. The steps below are the exact manual procedure for a fresh environment or if you need to re-apply them. Details and verification queries are in [`supabase/README.md`](supabase/README.md).

### 6.1 Apply the SQL migrations

Open **Supabase Dashboard → SQL Editor → New query**, paste a migration file, and click **Run**. Run them **in order**:

1. `supabase/migrations/202612180001_admin_dashboard_access.sql`
   - Grants DML on `products` / `promotion_banners`, `UPDATE` on `orders`, `SELECT` on `order_items` / `customer_profiles` to `authenticated`.
   - Adds the `Admins read all customer profiles` SELECT policy on `customer_profiles`.
   - Adds `orders`, `order_items`, `products`, `promotion_banners`, `customer_profiles` to the `supabase_realtime` publication and sets `replica identity full` on them.
2. `supabase/migrations/202612180002_media_storage_bucket.sql`
   - Creates the public `aurvans-media` bucket (5 MB limit; JPG/PNG/WEBP/AVIF/GIF).
   - Adds storage policies: public read; admin-only insert/update/delete.
3. `supabase/migrations/202612180003_skip_admin_customer_profiles.sql`
   - Updates the shared `handle_new_customer()` trigger so accounts whose `raw_app_meta_data.role` is `admin` do not receive a `customer_profiles` row (customers are unchanged).

All files are idempotent and wrapped in a transaction. `supabase/schema.sql` is a complete idempotent snapshot for setting up a brand-new project; do not run it over the live database unless you intend to reconcile the entire schema.

### 6.2 Create the admin user

**Recommended path (Supabase Dashboard):**

1. Go to **Authentication → Users → Add user → Create new user**.
2. Enter the admin email and a strong password. Enable **Auto Confirm User** (or confirm the user afterwards) so sign-in works immediately.
3. In **SQL Editor**, set the trusted `app_metadata` role and remove any customer profile the signup trigger created:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                        || jsonb_build_object('role', 'admin')
where email = 'admin@your-domain.com';

delete from public.customer_profiles
where id = (select id from auth.users where email = 'admin@your-domain.com');
```

4. Sign in at the dashboard with that email/password. If the user was already signed in, sign out and back in so the new JWT includes `role: "admin"`.

RLS checks `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'`, so only `raw_app_meta_data` (not user-editable `user_metadata`) is trusted.

<details>
<summary>SQL-only fallback (used for test accounts; not the official Dashboard path)</summary>

If you cannot use the Dashboard user form, an equivalent account can be inserted directly (password hashed with Supabase's `extensions.crypt`):

```sql
with new_user as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
    'admin@your-domain.com',
    extensions.crypt('REPLACE-WITH-A-STRONG-PASSWORD', extensions.gen_salt('bf')),
    now(), '', '', '', '',
    '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb,
    '{}'::jsonb, now(), now(), false, false
  ) returning id
)
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id, id, jsonb_build_object('sub', id::text, 'email', 'admin@your-domain.com', 'email_verified', true, 'phone_verified', false),
       'email', now(), now(), now()
from new_user;
```

This is a workaround rather than a documented Supabase API and may change; prefer the Dashboard method.

</details>

### 6.3 Configure `order-email` SMTP secrets

The Edge Function `order-email` already exists in the project. The admin app calls it with the signed-in admin's JWT:

```json
{ "event": "new_order" | "order_confirmed" | "order_delivered", "order_id": "<order uuid>" }
```

Currently the secrets are **not configured**, so the function returns **HTTP 503** with `SMTP is not configured yet...`. The dashboard maps this to the friendly toast "Customer emails are not set up yet. The order update was saved - please ask your website administrator to finish email setup." and the order status is still saved; the raw SMTP error is not rendered in the admin UI.

Set these secrets in **Supabase Dashboard → Project Settings → Edge Functions / Edge Function secrets** (or with the Supabase CLI):

```powershell
supabase secrets set `
  SMTP_HOST="smtp.your-provider.com" `
  SMTP_PORT="465" `
  SMTP_USER="smtp-user" `
  SMTP_PASS="smtp-password-or-app-key" `
  SMTP_FROM="Aurvans Perfumes <orders@your-domain.com>" `
  --project-ref lixqkoclylweybnhiycq
```

Do **not** put SMTP credentials or the service-role key in `.env.local` or any `VITE_*` variable. No frontend rebuild is required after setting secrets.

### 6.4 Storage

`aurvans-media` is created by migration `0002`. Admin uploads go to `products/` or `promotions/` with a timestamped filename. Uploaded files are validated in the browser (`image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`, max 5 MB) and again by the bucket + storage RLS policies. Legacy paths (`/images/...`) continue to resolve to the storefront via `VITE_STOREFRONT_URL`.

---

## 7. Security model (RLS)

| Table | Public / anon | Customer (`authenticated`, non-admin) | Admin (`app_metadata.role = 'admin'`) |
| --- | --- | --- | --- |
| `products` | `SELECT` active rows only | `SELECT` active rows only | Full CRUD |
| `promotion_banners` | `SELECT` active rows inside their `starts_at`/`ends_at` window | Same as public | Full CRUD |
| `orders` | None | `SELECT` own orders; no `UPDATE` | `SELECT` all, `UPDATE` status/timestamps |
| `order_items` | None | `SELECT` items of own orders | `SELECT` all |
| `customer_profiles` | None | `SELECT`/`UPDATE` own row | `SELECT` all |
| `cart_items` / `wishlist_items` | None | Manage own rows | No special access |
| `storage.objects` (`aurvans-media`) | Public read | Public read | Read + upload/update/delete |

Additional notes:

- Table privileges are granted separately from RLS; migration `0001` adds the missing grants needed for the existing admin RLS policies to take effect. Non-admin authenticated users still have no matching admin policy and are denied (verified).
- Admin writes use the user's own JWT. No `service_role` key exists in either frontend.
- `place_customer_order` (security definer) is the only way customers create orders; it decrements stock and snapshots prices. Customers cannot change order status directly.
- The admin identity check in the UI (`user.app_metadata.role === 'admin'`) is a UX gate; the real enforcement is server-side RLS + grants.

---

## 8. Sync, caching, Realtime and storefront promotions

### Admin cache (`src/lib/cache.js`)

- `cachedFetch(key, fetcher, { ttl, staleTtl, force, onBackground })` keeps entries in memory and mirrors them in `sessionStorage` under `aurvans_admin_cache_v1:<key>` (tab-scoped, survives page reloads, cleared on sign-in/sign-out).
- TTLs: lists/details 15–20 s (`products:list`, `products:item:<id>`, `orders:list`, `orders:item:<id>`, `promotions:list`, `promotions:item:<id>`, `customers:list`, `customers:item:<id>`, `dashboard`). Stale entries (up to 10 min) render immediately while a single background refresh runs (`onBackground` updates state when it resolves). Concurrent callers for the same key share one in-flight request, and a generation guard stops an invalidated request from writing stale data back.
- Mutations invalidate the affected prefixes (`products:` + `dashboard`; `orders:` + `customers:` + `dashboard`; `promotions:`). `useRealtimeRefresh` maps each table to prefixes (`products` → products/dashboard, `orders`/`order_items` → orders/customers/dashboard, `promotion_banners` → promotions, `customer_profiles` → customers/dashboard), invalidates immediately, then re-runs the page loader after a 350 ms debounce.
- Window focus / `visibilitychange` re-runs the loader; while the cache is fresh no request is made, so switching tabs does not create request storms. Manual **Refresh** passes `force` to bypass the cache.
- Probe result: first visits made one expected query per data source; a full round trip through every page, simulated focus/visibility events and re-opening Settings added **0** additional Supabase requests.

### Storefront cache (`src/lib/cache.js`, `src/lib/supabase.js`, `src/pages/Home.jsx`)

- `fetchStoreProducts` and `fetchActivePromotions` cache results in `localStorage` under `aurevan_cache_v1:storefront:products` / `aurevan_cache_v1:storefront:promotions` (TTL 180 s, stale up to 30 min). Fresh entries return immediately; stale entries render immediately while one background refresh updates the page; in-flight requests are deduplicated.
- Realtime events on `products` / `promotion_banners` invalidate only that table's storefront cache and reload content after a 250 ms debounce; a request counter ignores out-of-order responses.
- Focus/visibility fallback refreshes only when data is older than 60 s; a 180 s interval while the tab is visible covers rows hidden/paused by RLS (paused promotions or deactivated products are not broadcast to anonymous visitors).
- Probe result: exactly **1** `/rest/v1/products` and **1** `/rest/v1/promotion_banners` request on load, and still 1/1 after FAQ navigation, Home remount, simulated focus and full reload within the TTL.

### Promotions & placement (`src/components/PromotionSections.jsx`)

- **hero** — rendered after the service ribbon and before the collection ribbon.
- **mid_page** — rendered after "Coming soon" and before the brand-story section.
- **popup** — opens ~1.8 s after load once per browser session (key `aurevan-promo-<id>` in `sessionStorage`); close button, Escape and backdrop dismiss it.
- Optional `mobile_image_url` is served through `<picture><source media="(max-width: 640px)">` with the desktop image as fallback. Verified via `img.currentSrc`: phones (360/390 px) pick the mobile images, tablets/desktops (768/1440 px) pick the desktop images.

### Storefront mobile hero & brand story

- Mobile hero is an integrated full-bleed cover panel (`clamp(540px, 155vw, 660px)`); the photo is absolutely positioned (`top: -8%`, height `108%`, `object-fit: cover`, `object-position: 81% center`) with a vertical shade and a bottom-anchored copy block + index line.
- Mobile brand story uses an `84px minmax(0,1fr)` grid: monogram top-start, copy to its right, full-width photo beneath; reveal animations only animate opacity/y with low thresholds.
- Rendered copy on FAQ, Privacy and Terms pages no longer mentions "preview" or "checkout is not connected yet"; the bag and checkout flow (including email OTP sign-in) is described as live.

---

## 9. Order email behaviour

`changeOrderStatus()` in `src/lib/orders.js`:

1. Saves the new status (and `confirmed_at` / `delivered_at` when applicable) with the admin's JWT.
2. Calls `order-email` with `order_confirmed` or `order_delivered` (cancelling sends no email).
3. Never throws for email failures — returns `{ sent, error }`. `OrderStatusActions` shows a success toast when sent, or a friendly error toast when email fails while the status remains saved.
4. "Resend new-order email" calls the function with `new_order`.

Email errors are translated in `friendlyEmailError()`: missing SMTP secrets, SMTP connection failures and unavailable mail functions all surface as "Customer emails are not set up yet. The order update was saved - please ask your website administrator to finish email setup." The raw SMTP/function response is only logged to the console for developers, never shown in the admin UI.

---

## 10. Verification report

### Tested (live Supabase project + both dev servers)

- **REST/DB integration suite — 42/42 checks passed** (temporary script, not committed): admin login and JWT role claim; admin reads of products/orders/promotions/profiles; product create, update, activate/deactivate; promotion create, pause/resume and anon visibility (live vs paused); anonymous restrictions; non-admin RLS denials on admin reads/writes; storage upload, public read, delete and non-admin upload denial; order placed via `place_customer_order` with stock decrement; customer blocked from updating order status; admin confirm/deliver; `order-email` returning its real 503 error while the order status was preserved; test data cleaned up afterwards.
- **Migration `0003` trigger test:** a directly inserted admin user did not receive a `customer_profiles` row; a customer user did; temporary users removed.
- **Admin cache & copy probe (Playwright, signed in as a temporary admin):** Dashboard made one query each to `orders`, `products` and `customer_profiles`; first visits to Orders, Products, Promotions and Customers made one list fetch per data source; a full round trip through all pages, simulated focus/visibility events and returning to Settings added **0** extra `/rest/v1/*` requests. Settings health checks reported all five sources OK in ~1.2 s. Rendered-text scans on Login, Dashboard, Orders, Products, Promotions, Customers and Settings (desktop + 390 px) found zero technical terms (Supabase, RLS, bucket, SMTP, Edge Function, app_metadata, env, migration, schema, Realtime, policy, etc.) and none of the removed login note; 0 overflow on Login and Settings at 390 px.
- **Admin responsive & content audit (Playwright, signed in, `localhost:5180`):** login + all 10 routes audited at `360×800`, `390×844`, `430×932`, `768×1024`, `1024×768` and `1440×900` — **0 horizontal overflow, 0 overflowing elements, 0 broken images, 0 console/page errors, 0 technical-term hits and 0 raw UUIDs** on every page. Raw order/customer UUIDs and the "Customer ID" row were removed from the Orders table and customer profile during this pass; the Orders table now shows the shipping city under the order number and the search placeholder no longer says "ID".
- **Live commerce E2E (browser-driven, storefront `localhost:5177` + admin `localhost:5180`):** the storefront loaded with 1 products + 1 promotions request. Creating "Midnight Smoke Oud" in the admin product form (URL image, price 5,800, compare 6,500, stock 9) made it appear on the open storefront in ~75 ms via Realtime without a reload; the card showed the correct price/compare and the details modal showed the full description, price and "Available to order · Delivery across Pakistan". **Buy Now** added the item and opened the bag panel; **Proceed to checkout** with a signed-in customer placed order `AUR-66142241C6` via `place_customer_order` (toast shown, bag closed, badge reset). The admin Orders page updated live without reload and the drawer showed the item, SKU, total, customer note and totals. **Confirm order** saved `confirmed` and surfaced only the friendly "Customer emails are not set up yet. The order update was saved - please ask your website administrator to finish email setup." toast; **Mark delivered** saved `delivered` with the same friendly message. The database confirmed the order ended `delivered` and stock decremented 9 → 8. Unauthenticated checkout hands off to the email-OTP sign-in panel ("Sign in with your email OTP to continue checkout.").
- **Realtime admin ↔ storefront test:** editing the live hero promotion title in admin context A updated a second admin tab (cache invalidated by Realtime) and the open storefront in ~1.25 s without either page reloading; restoring the title propagated in ~0.92 s. Zero console errors.
- **Storefront promotions/cache probe (desktop 1440 + phones 390/360):** popup, hero and mid-page banners rendered with seeded test copy; DOM order verified (`service-ribbon` ≤ hero ≤ `collection-ribbon`; `coming-soon` ≤ mid-page ≤ `brand-story`). Popup measured 350×420 at 390 px and 323×420 at 360 px; hero/mid images used the mobile `<source>` at 360/390 and desktop images at 768/1440 (`img.currentSrc`). Request counts stayed at 1 products + 1 promotions after FAQ navigation, Home remount, simulated focus and full reload; cache keys present in `localStorage`. Zero console errors, failed requests or overflow at every viewport.
- **Mobile hero / brand-story geometry:** at 390 px the hero is 605 px tall with copy inside the panel; at 360 px it is 558 px with copy fully inside; the brand story shows the 84 px monogram beside the copy with a full-width photo below at both widths; zero horizontal overflow before/during/after scrolling.
- **Baseline cleanup & post-cleanup storefront:** all smoke data removed — products 7 → 5 (`hawas-ice`, `flora`, `sultan`, `blue-eyes`, `fogg`; original `NULL` prices, stock 0, active + featured, sort order 1–5 and original image paths unchanged), 0 promotions, 0 orders, 0 order items, 0 customer profiles, 0 cart/wishlist rows, 0 auth users and 0 storage objects. After cleanup the storefront shows exactly 5 products, no promotion banners/popups, 15 images with none broken, 1 products + 1 promotions request, zero overflow and zero console/failed requests at 1440, 768, 390 and 360 px.
- **Production builds:** `npm run build` in `aurvans-admin` succeeds (`vite v8.4.4`, ~7.8 s); `pnpm build` in `aurvans-perfumes` succeeds (~5.6 s; the pre-existing >500 kB chunk-size warning remains, non-blocking).
- **Vercel config:** `vercel.json` added with SPA rewrite and asset cache headers; deployment itself has not been run from this environment.

### Not tested / known limitations

- **Real email delivery** was not tested because SMTP secrets are not configured; only the real 503 path, the friendly error mapping and status preservation were verified. Once secrets are set, send a test confirmation/delivery and check the Edge Function logs.
- **Email OTP sign-in** copy and redirect from checkout were verified, but no live inbox code entry was exercised end-to-end (the commerce E2E used a real customer session issued by Supabase Auth).
- The browser **file-picker upload** inside `ImageUploader` was not exercised with a real OS file dialog; the upload/storage policy path was verified via direct Storage API calls in the integration suite, and URL-based images were verified in the browser.
- Automated browser checks used headless Chrome (Playwright-core) at the viewport widths above; Firefox, Safari/WebKit, Edge and physical touch devices were not tested, and no permanent test suite is committed.
- On mobile below 1024 px, Products and Orders use card lists instead of tables; full tables return at 1024 px and above.
- Storefront hiding/pausing relies on the focus/interval fallback (focus only refreshes when data is older than 60 s; interval 180 s) because Realtime applies RLS to anonymous subscribers; visible-row edits arrive immediately.
- Opening several storefront tabs in the same browser context logs the benign Supabase `Multiple GoTrueClient instances` warning and a dev-only Strict Mode WebSocket teardown warning in development; the production build does not double-mount effects and audits showed zero console errors.
- No permanent admin user exists in the project after cleanup; create one with §6.2 before real use.

---

## 11. Troubleshooting

| Symptom | Fix |
| --- | --- |
| "This account does not have admin access" | Set `raw_app_meta_data.role = 'admin'` on the user, delete any `customer_profiles` row for it, then sign out and in again. |
| Dashboard shows permission denied / "Dashboard data unavailable" | Migration `202612180001_admin_dashboard_access.sql` has not been applied (grants/policies/Realtime). Apply it in the SQL Editor. |
| Upload says bucket `aurvans-media` does not exist | Apply `202612180002_media_storage_bucket.sql`. |
| Upload is blocked by storage permissions | Confirm the signed-in user has `app_metadata.role = 'admin'` and the storage policies from migration `0002` exist. |
| Legacy product images are broken in the admin app | Set `VITE_STOREFRONT_URL` to a reachable storefront URL (the `/images/...` files are served by the storefront) and restart the dev server. |
| Order confirm/deliver shows "Customer emails are not set up yet…" | Configure the `order-email` secrets (§6.3). The order status was still saved; the raw SMTP/function reason is only in the browser console and Edge Function logs. |
| Product delete is blocked | The product is referenced by an existing order; hide it from the storefront instead (safe-delete protection). |
| Admin user appears in Customers | Delete its `customer_profiles` row (SQL in §6.2). Migration `0003` prevents this for future admin inserts. |
| Realtime changes take a few seconds | The storefront debounces 250 ms; hidden/deactivated rows intentionally rely on the focus (60 s minimum age) / 180 s interval fallback. For the admin cache, press **Refresh** to bypass the 15–20 s TTL, or check the tab is still signed in. |

---

## 12. Related documentation

- [`supabase/README.md`](supabase/README.md) — SQL file descriptions, execution order, verification queries, manual Supabase checklist.
- [`vercel.json`](vercel.json) — Vercel SPA rewrites and asset cache headers (see §5 Deploy to Vercel).
- GitHub repository: `https://github.com/hunainhaidre78822-stack/aurvan-perfumes-dashboard`.
- Customer storefront: `E:\Personal doc\aurvans-perfumes\` (separate Vite project, port 5177, deploy separately; legacy `/admin` route removed; uses `localStorage` cache + Supabase Realtime + focus/interval fallback refresh; mobile hero/brand story and promotion placements documented in §8).
