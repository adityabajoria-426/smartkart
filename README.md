<p align="center">
  <img src="public/favicon.svg" width="76" alt="SmartKart logo">
</p>
<h1 align="center">SmartKart</h1>
<p align="center"><strong>Better Shopping</strong><br>A clear shopping companion. A separate workspace for store staff.</p>
<p align="center"><strong>TypeScript · React · Three.js · Cloudflare D1</strong><br>v2.4 · Software demo · Private team project</p>
<p align="center">
  <a href="START_HERE.md">Run locally</a> ·
  <a href="SOFTWARE_ROADMAP.md">Software roadmap</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="GITHUB_SETUP.md">GitHub setup</a>
</p>

![SmartKart 3D dashboard with entrance and exit docking stations](docs/images/dashboard-preview.jpg)

*Earlier v2 staff dashboard preview. This image does not show the v2.3 shopper redesign; see the v2.4 verification report for current browser coverage; actual-phone verification remains pending.*

## What SmartKart does

SmartKart connects a shopper's list and store route with a retailer's trolley and
bay operations. Customers can plan a shop without registering for an app account;
staff can manage the catalogue, assistance requests and simulated trolley journeys.
The concept uses no deposit or checkout/payment-system integration.

| Shopper companion | Store workspace |
| --- | --- |
| List and Navigation views; 2D first, optional 3D | Five-bay trolley operations demo |
| One product/aisle search with large Add controls | Product editor and archive controls |
| Private guest and saved member lists | Validated CSV import and current-data export |
| Quantities and reusable shopping lists | Staff/admin permission checks |
| Moving demo guidance, turns and closure detours | Task queue, alerts, analytics and maintenance |
| Entrance pickup and exit return stations | Simulated verified-return workflow |

## Current release

**v2.4** adds verified identity handling, protected response ordering, catalogue revision caching, deferred 3D/staff tools, bounded history with pagination, paused trip recovery, ranked search and shopper/staff help status tracking. It also adds browser workflow checks and a Windows startup CI job.

Read [the v2.4 reliability notes](docs/reliability-v2.4.md), [authentication deployment requirements](docs/authentication.md) and [verification results](docs/v2.4-verification.md). Production authentication still needs provider configuration and a deployment check; no hosting settings are changed by this update.

The v2.3 shopper foundation provides a shopper menu with **Shop, My lists, Help, Account**, a
prominent product search and Start shopping action, clearer next-item guidance,
and larger quantity/check-off controls. Staff operations have their own workspace.

Navigation starts in 2D. A labelled demo walk updates the position dot, turn
instructions and distance, and recalculates the next leg when the position or
remaining list changes. Manual location selection is available immediately.
A browser location adapter is implemented but **disabled until the store map is
surveyed, calibrated and physically validated**. Read [navigation notes](docs/live-navigation.md).

This is a **software demonstration**. The 100 × 78 m layout is synthetic, product
prices are reference data, inventory availability is not connected, and dock
signals are simulated. It does not yet provide real indoor shopper or trolley
tracking. Chromium desktop and mobile-emulation workflows pass; actual-phone checks remain pending.
The existing catalogue administration, private named lists and account controls
are retained. See the [roadmap](SOFTWARE_ROADMAP.md) for release gates.

## Quick start

Use Node.js 24.x. Open a terminal in the folder containing `package.json`:

```sh
npx --yes pnpm@11.25.0 install --frozen-lockfile
node scripts/setup-local.mjs
npm run dev
```

Open the local address printed by the server. `/shop` starts guest shopping.
`/account` provides the portable development sign-in for a local demo administrator.
This local sign-in does not require a real ChatGPT account and is not a production
identity service. Setup creates a fresh local database and preserves records when
rerun. Read [START_HERE.md](START_HERE.md) for Windows instructions and troubleshooting.

## Architecture

| Layer | Implementation |
| --- | --- |
| Interface | React + TypeScript, Vinext, Tailwind CSS and existing UI primitives |
| Store visualisation | Three.js 3D scene, Canvas fallback and SVG 2D map |
| Navigation | Walkway graph, position-based next-leg routing, turn instructions and optional calibrated browser readings |
| Server | Cloudflare-compatible Worker API handlers and server-rendered pages |
| Persistence | Cloudflare D1, prepared SQL, Drizzle schema and append-only migrations |
| Access | Verified Access JWTs in configured deployments; signed loopback demo identity; application roles and private guest/member lists |

The shopper and staff views share the same data contracts. Permissions are checked
on the server. Mutations use revision checks and transactional batches; request
receipts protect completed operations against replay.

## Find the code

| Folder | Responsibility |
| --- | --- |
| `app/` | Pages, API routes and application styles |
| `components/` | Dashboard, catalogue, lists, accounts and store views |
| `lib/` | Routing, validation, shared types and demo catalogue seed |
| `db/` | Data access, account context, ownership and transactional updates |
| `drizzle/` | Versioned SQL migrations and schema snapshots |
| `scripts/` | Local setup, build helpers and verification scripts |
| `docs/` | Feature notes and dashboard preview |
| `.github/` | CI workflow, issue templates and pull-request template |

## Quality checks

```sh
npx --yes pnpm@11.25.0 exec tsc --noEmit --incremental false
node scripts/check-map.mjs
node scripts/check-navigation.mjs
pnpm test:logic
node scripts/check-accounts.mjs
node scripts/check-catalogue-lists.mjs
npm run build
node scripts/check-http.mjs
pnpm test:startup
pnpm exec playwright install chromium
pnpm test:browser
```

The source passed these checks before export. They cover moving navigation, routing, ownership,
permissions, migrations, CSV handling, list operations and compiled Worker APIs.
The included **SmartKart CI** workflow runs them on pushes to `main` and pull
requests targeting `main`. The new version must pass CI on its pull request after upload.
It performs checks only and does not deploy a website.

## Build together

Use one feature branch per task, open a pull request, and ask your teammate to
review it. Keep `main` usable. [CONTRIBUTING.md](CONTRIBUTING.md) contains the shared
workflow and [SOFTWARE_ROADMAP.md](SOFTWARE_ROADMAP.md) gives the prioritised backlog.
Both developers get separate local databases. GitHub code changes do not update
the original hosted SmartKart site automatically.

## Data and third-party notices

The seeded catalogue derives from Suraj Jha's BigBasket dataset under
CC BY-NC-SA 4.0. Preserve its attribution and use authorised retailer data for a
commercial deployment. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and
[SMARTKART_README.md](SMARTKART_README.md).

No repository-wide software licence has been selected in this package. Existing
third-party notices and dataset terms remain applicable.

---

[Setup](START_HERE.md) · [Roadmap](SOFTWARE_ROADMAP.md) · [Navigation](docs/live-navigation.md) · [Catalogue & lists](docs/catalogue-and-lists.md) · [Framework reference](FRAMEWORK_REFERENCE.md)
