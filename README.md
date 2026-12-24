# Era Wovens — Ethnic Fashion E-Commerce (preview)

> **Status: M0–M3 working slice, not production-ready.** The storefront, catalogue, cart, bulk orders, checkout, COD and a Razorpay **Test Mode** payment flow run end-to-end locally. Accounts/admin are not built yet (see [Known limitations](#known-limitations)). The payment service **refuses to start with live keys**. The full original specification is kept in [`docs/SPECIFICATION.md`](docs/SPECIFICATION.md).

An original, premium storefront for sarees and ethnic wear (ivory / champagne gold / plum identity), with a Java microservice backend. Product imagery is **original procedural SVG artwork** generated from each product's motif and colourway — no third-party photos, copy or branding.

## What is implemented

| Area | Implemented in this milestone |
|---|---|
| Storefront (`apps/storefront`) | Next.js 16 + React 19 + Tailwind 4. Home, collections, bulk orders, search, product detail, quick view, wishlist (device-local), cart (regular + bulk tabs), checkout, order confirmation / test payment, my orders, order tracking, about, contact, FAQ, policy drafts, 404/error/loading states. Mega-menu, mobile drawer, filter drawer, sticky mobile add-to-bag. Nonce-based CSP. |
| `api-gateway` | Spring Cloud Gateway: only public entry point, routing allowlist, Redis rate limits (stricter on checkout/payments/order lookup), exact-origin CSRF check, HttpOnly guest-session cookie (forwarded only as SHA-256), strips spoofable headers, request IDs, security headers, 512 KB body limit. |
| `catalog-service` | Collections, products, colour variants; filters (colour, fabric, price, in-stock), sort, pagination, PostgreSQL full-text search; authoritative SKU price lookup (internal). |
| `inventory-service` | Stock levels, all-or-nothing reservations with TTL, commit/release, expiry sweeper, append-only movement audit. Atomic conditional updates — concurrency-tested to never oversell. |
| `cart-service` | Guest carts keyed by session hash; separate REGULAR and BULK carts; per-line limits, stock checks, bulk minimum (10 units, mixed SKUs configurable); IDOR-safe item ownership. |
| `checkout-service` | Server-side pricing (integer paise): GST-inclusive tax component, coupons, shipping rules, COD fee; HMAC-signed, expiring quotes; re-pricing immediately before order placement; idempotent order placement (`Idempotency-Key`), compensation on failure. |
| `order-service` | Explicit state machine, immutable item/price snapshots (DB triggers), status history, transactional outbox → RabbitMQ, payment-window expiry, ownership-checked reads, order lookup by number + email. |
| `cod-service` | COD eligibility (PIN code, order-value cap incl. fee, bulk exclusion, pending-order and RTO abuse limits), idempotent confirmation, collection/RTO reconciliation with actor audit. Phone numbers stored only as HMAC. |
| `payment-service` | Razorpay **Test Mode only**: server-created provider orders (only the public `rzp_test_` key reaches the browser), checkout signature verification (constant-time HMAC), authoritative payment fetch, webhook HMAC over the raw body with a separate secret, event-id dedupe, amount/currency/ownership checks. |
| `notification-service` | RabbitMQ consumer with DLQ and inbox dedupe; email adapter logs a masked "would send" line (no provider wired yet). |

## Architecture

```mermaid
flowchart TD
    B[Browser] -->|same-origin /api/v1/*| W[Next.js storefront :3000]
    W -->|rewrite| G[API gateway :8080]
    G --> C[catalog :8081]
    G --> K[cart :8083]
    G --> X[checkout :8084]
    G --> O[order :8085]
    G --> D[cod :8086]
    G --> P[payment :8087]
    C -.internal.-> I[inventory :8082]
    K -.internal.-> C & I
    X -.internal.-> K & C & I & O & D
    O -.internal.-> I
    P -.internal.-> O
    P --> R[Razorpay Test API]
    O -->|outbox| Q[(RabbitMQ)] --> N[notification :8088]
    G --- RL[(Redis rate limits)]
```

* Every service owns its own PostgreSQL database **and login role**; no service can read another's tables.
* Services accept only callers presenting an internal token: `ROLE_GATEWAY` for `/api/**`, `ROLE_SERVICE` for `/internal/**`, everything else denied. (Interim until mTLS/workload identity — see threat model.)
* `libs/service-platform` holds only cross-cutting servlet concerns (security filter, request IDs, error mapping). No shared entities.

## Run it locally

Prerequisites: JDK 21, Maven 3.9, Node 22 + pnpm 10, Docker.

```bash
scripts/dev-env.sh                 # creates .env with random local secrets (never committed)
scripts/run-local.sh               # Postgres/Redis/RabbitMQ in Docker, 9 services, storefront on :3000
open http://localhost:3000
scripts/run-local.sh stop          # stop services (docker compose -f infra/compose.yaml down to stop infra)
```

Demo coupons: `WELCOME10` (10% off retail ≥ ₹2,000, max ₹1,000), `FESTIVE500` (₹500 off ≥ ₹5,000), `BULK5` (5% off bulk ≥ ₹15,000).

**Online payments (optional):** add your Razorpay **test** keys to `.env` (`RAZORPAY_KEY_ID=rzp_test_…`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), set `RAZORPAY_ENABLED=true`, restart. Point a Razorpay test webhook (`payment.captured`, `order.paid`, `payment.failed`) at `https://<public-host>/api/v1/webhooks/razorpay`. Without keys the storefront shows online payment as unavailable and COD works.

## Order-now flow (live site)

Since 2026-12-23 the storefront takes orders without online payment:

1. Customers add sarees to a **bag kept in their browser** and tap **Order now**.
2. `/order` collects name, mobile/WhatsApp number, delivery address and notes.
3. `POST /api/store/order` re-prices the bag from the server-side catalogue (browser prices are never used), checks minimum quantities and stock, then
   * **emails the order to the owner** (FormSubmit by default; Resend if a key is configured), and
   * returns a **pre-filled WhatsApp chat** (`wa.me`) to the owner's number, which opens on the customer's phone ready to send.
4. Era Wovens confirms availability, delivery charges and payment with the customer directly. No payment is taken on the site and no orders are stored on the server (the email is the record).

Set these in the Vercel project (Settings → Environment Variables, Production + Preview), then **redeploy**:

| Variable | Example | Notes |
|---|---|---|
| `OWNER_EMAIL` | `orders@yourdomain.com` | Where order emails go |
| `OWNER_WHATSAPP_NUMBER` | `919876543210` | Country code + number, digits only |
| `OWNER_FORMSUBMIT_ID` | `a1b2c3d4…` | Optional: the random ID FormSubmit emails after activation; hides the address from the page |
| `RESEND_API_KEY` | `re_…` | Optional: send email server-side via Resend instead of FormSubmit |
| `OWNER_UPI_ID` | `erawovens@okaxis` | UPI ID that receives online payments. Online payment is offered only when set. Prefer a **business/merchant** UPI ID — some apps limit pay-links to personal IDs |
| `OWNER_UPI_NAME` | `Era Wovens` | Optional payee name shown in the UPI app |
| `DELIVERY_CHARGE_RUPEES` | `50` | Optional flat delivery charge per order (default ₹50) |
| `BLOB_READ_WRITE_TOKEN` | set by Vercel | Private Vercel Blob store `era-wovens-orders`; enables short order-PDF links (`/o/<order>-<key>`). Without it, messages fall back to the long self-contained link |
| `ORDER_LINK_SECRET` | random 40+ characters | Signs the printable shipping-label links (keep secret; changing it invalidates old label links) |
| `BUSINESS_ADDRESS` | `12 Market Road, Chennai 600001` | Optional; shown on Contact and policy pages |
| `GRIEVANCE_OFFICER` | `A. Kumar` | Optional; named grievance officer shown on Contact, Terms and Privacy (expected under the Consumer Protection (E-Commerce) Rules, 2020) |

**Shipping label (PDF).** Every order email and WhatsApp message starts with a "Shipping label (PDF)" link. It opens an A4 label to print and paste on the parcel: a QR code at the top (order ID, customer, phone, PIN, pieces, total, payment), the order ID, ship-to name/address/phone/email, items with supplier codes, totals and notes. There is no order database — the link itself carries the order, compressed and signed with `ORDER_LINK_SECRET`, so it can't be altered.

**Payment.** After the delivery details the customer chooses **UPI** or **Cash on delivery**; a flat delivery charge (default ₹50) is added to every order. *COD*: the order email is sent and WhatsApp opens with the order. *UPI*: the order email is sent, then (on phones) the UPI app opens with the exact total and the order reference as the note; on computers a QR code and the UPI ID are shown. After paying, the customer taps **I've paid — send on WhatsApp**, which sends the order plus their UPI transaction ID (UTR). UPI pay-links cannot confirm payment automatically — check the amount and UTR in your bank/UPI app before dispatch.

**Email without any account (default): FormSubmit.** The order is emailed through [FormSubmit](https://formsubmit.co) — no sign-up and no API key. The first time an order is placed, FormSubmit sends the owner an email with an **Activate Form** button; click it once, and every later order arrives as a neat table email (subject `New order ERA-… — N sarees, ₹… — Customer`). The order details are built and priced on the server; the customer's browser forwards them to FormSubmit.

Until `OWNER_WHATSAPP_NUMBER` or `OWNER_EMAIL` is set, "Order now" answers "Online ordering is being set up".

**Catalogue.** Products live in `apps/storefront/src/data/catalog.json` — currently the 13 Rathi Silks bulk-order uniform sarees (₹520 each), imported 2026-12-23, with a **minimum of 10 sarees per order across any designs** (`orderMinimumUnits`), enforced in the bag, on the order page and by the server. Order emails and WhatsApp messages include each saree's supplier code (e.g. `WSR2191`). To load the Rathi Silks bulk-order range (Era Wovens is authorised to resell it), save `https://www.rathisilks.com/collections/bulk-order/products.json` from a browser and run:

```bash
node scripts/import-shopify-collection.mjs products.json --min 1   # --min = default minimum pieces when a product doesn't state one
```

This writes the catalogue (names, per-option prices, descriptions, colours, minimums) and downloads up to 3 photos per saree into `apps/storefront/public/products/`. Compare-at/MRP prices are not shown.

**Policies.** `/policies/terms` (Terms of Service), `/policies/privacy` (Privacy Policy), `/policies/security`, `/policies/shipping` and `/policies/returns` describe this ordering flow. Contact details on them come from the variables above. Have them reviewed by a legal adviser for your business.

**Legacy code.** The earlier backend checkout (cart-service, server quotes, COD, Razorpay test payments, order tracking, catalogue-preview mode) is kept in the storefront source **commented out** under `LEGACY (disabled 2026-12-23)` headers, and the Java services under `services/` are unchanged but no longer used by the site. Each block says how to restore it.

## Hosted catalogue preview (Vercel)

`apps/storefront` is deployed to Vercel as **https://era-wovens.vercel.app** (project `era-wovens`, root directory `apps/storefront`, production branch = this repo's default branch).
Vercel hosts only the Next.js site, so with no `GATEWAY_URL` configured it runs in **catalogue preview mode**: browsing, filters, search, product pages and the wishlist work from the bundled seed catalogue, and ordering is closed with an "ordering opens soon" message (no carts, orders or payments are simulated). To make ordering live, host the backend (gateway + services + Postgres/Redis/RabbitMQ) somewhere that runs containers, then set `GATEWAY_URL` (and `PUBLIC_APP_URL`, `SECURE_COOKIES=true`) in the Vercel project.

## Tests

| Suite | Command | Result (this commit) |
|---|---|---|
| Backend unit + integration (Testcontainers Postgres/RabbitMQ) | `mvn verify` | **53 passed, 0 failed** across 10 modules |
| Storefront type check / production build | `pnpm typecheck && pnpm build` | pass |
| E2E (Playwright, live local stack, desktop + mobile) | `cd apps/storefront && pnpm test:e2e` | **6 passed** |
| Dependency audit | `pnpm audit --audit-level high` | no known vulnerabilities |

Notable cases covered: 25 concurrent buyers for 5 units → exactly 5 reservations; all-or-nothing reservation rollback; reservation expiry; idempotent order creation and checkout replay; idempotency-key reuse with a different body rejected; tampered order snapshots rejected; illegal state transitions rejected; immutable snapshots; late capture after expiry → review; forged checkout signature, wrong-secret webhook, re-serialised webhook body, wrong amount — all rejected; duplicate webhook processed once; live keys / non-test mode refused at startup; COD limits and reconciliation; duplicate broker deliveries send one email; CSRF from foreign origin blocked; spoofed internal headers stripped; GST/discount allocation sums exactly.

Manually verified through the gateway: COD order placed, stock committed, cart emptied, confirmation event delivered; other sessions get 404 for the order; `/internal/**` not routable; services reject calls without the internal token (401); unknown JSON fields rejected.

Not yet verified: a real Razorpay test-mode transaction (needs your test keys), OWASP ZAP, load testing, Lighthouse scores.

## Known limitations

* **Not built yet:** `auth-service` (accounts, login, MFA, RBAC), `admin-service` / admin UI, cart merge-on-login, refunds orchestration, shipping/carrier integration, real email/SMS provider. Customers check out as guests; "My orders" is per browser.
* Service-to-service auth uses shared tokens (gateway vs service), not mTLS/workload identity.
* Catalogue filtering loads up to 500 candidate products and refines in memory (fine for this catalogue; move stock projection/OpenSearch before scaling).
* Coupon uses are not returned when an unpaid online order expires.
* GST rates (5% ≤ ₹2,500/piece, 18% above) and all policy pages are **drafts** to be confirmed by qualified advisers. Contact details are placeholders.
* No OpenAPI spec generated yet; see [`docs/api-contracts.md`](docs/api-contracts.md).
* Storefront CSP allows inline styles (`style-src 'unsafe-inline'`); scripts are nonce-restricted.

## Repository layout

```
apps/storefront/          Next.js customer site (+ e2e/ Playwright tests)
services/<name>/          Spring Boot 3.5 services (controller/ application/ domain/ infrastructure/ config/, db/migration)
libs/service-platform/    Shared servlet security + error handling (no domain code)
packages/design-tokens/   Colour/type/motion tokens
infra/                    Docker Compose for Postgres, Redis, RabbitMQ; per-service DB bootstrap; seed catalogue
scripts/                  dev-env, run-local, seed generator
docs/                     Specification, threat model, API contracts, decisions, runbooks
```
