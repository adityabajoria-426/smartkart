<p align="center">
  <img src="public/favicon.svg" width="76" alt="SmartKart logo">
</p>
<h1 align="center">SmartKart</h1>
<p align="center"><strong>Better Shopping</strong><br>Supermarket navigation and trolley operations, in one workspace.</p>
<p align="center"><strong>TypeScript · React · Three.js · Cloudflare D1</strong><br>v2.2 · Software demo · Private team project</p>
<p align="center">
  <a href="START_HERE.md">Run locally</a> ·
  <a href="SOFTWARE_ROADMAP.md">Software roadmap</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="GITHUB_SETUP.md">GitHub setup</a>
</p>

![SmartKart 3D dashboard with entrance and exit docking stations](docs/images/dashboard-preview.jpg)

*Dashboard design preview from the earlier v2 redesign. The v2.2 source also includes account permissions, catalogue administration and private named lists.*

## What SmartKart does

SmartKart connects a shopper's list and store route with a retailer's trolley and
bay operations. Customers can plan a shop without registering for an app account;
staff can manage the catalogue, assistance requests and simulated trolley journeys.
The concept uses no deposit or checkout/payment-system integration.

| Shopper companion | Store workspace |
| --- | --- |
| Interactive 3D and 2D store map | Five-bay trolley operations demo |
| Product search with aisle and shelf labels | Product editor and archive controls |
| Private guest and saved member lists | Validated CSV import and current-data export |
| Quantities and reusable shopping lists | Staff/admin permission checks |
| Walkway routing and closure detours | Task queue, alerts, analytics and maintenance |
| Entrance pickup and exit return stations | Simulated verified-return workflow |

## Current release

**v2.2** adds editable product records, CSV review/import/export and private named
lists to the existing dashboard and account foundation. The catalogue starts from
480 attributed dataset rows. Price, aisle and shelf changes feed into search and
shopping routes; archived products stay in saved lists but leave route planning.

This is a **software demonstration**. The 100 × 78 m layout is synthetic, product
prices are reference data, and dock signals are simulated. It does not provide
continuous trolley tracking. Hosted real-account sign-in and visual checks for
v2.2 remain unverified. See the [roadmap](SOFTWARE_ROADMAP.md) for release gates.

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
| Navigation | Walkway graph, Dijkstra paths, nearest-neighbour ordering and 2-opt improvements |
| Server | Cloudflare-compatible Worker API handlers and server-rendered pages |
| Persistence | Cloudflare D1, prepared SQL, Drizzle schema and append-only migrations |
| Access | Platform identity in hosted use; application roles, private list ownership and guest tokens |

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
node scripts/check-accounts.mjs
node scripts/check-catalogue-lists.mjs
npm run build
node scripts/check-http.mjs
```

The source passed these checks before export. They cover routing, ownership,
permissions, migrations, CSV handling, list operations and compiled Worker APIs.
The included **SmartKart CI** workflow runs them on pushes to `main` and pull
requests targeting `main`. Its first GitHub run still needs to succeed after upload.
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

[Setup](START_HERE.md) · [Roadmap](SOFTWARE_ROADMAP.md) · [Catalogue & lists](docs/catalogue-and-lists.md) · [Framework reference](FRAMEWORK_REFERENCE.md)
