# SmartKart v2.4 — start here

This update improves identity verification, request reliability, loading, trip recovery, search and help tracking. Prepared 30 September 2026.

## Updating your working v2.3 copy

Stop the running server with Ctrl+C. Use the supplied update ZIP's `APPLY_UPDATE.md` and guarded updater against a clean v2.3 Git working tree. It checks compatibility and creates `feature/reliability-v2.4`; it does not commit, push or deploy.

Then run from the existing `smartkart` folder:

```sh
pnpm install --frozen-lockfile
node scripts/setup-local.mjs
pnpm dev
```

Playwright is the only added development dependency. Migration 0003 adds three history indexes; setup preserves existing data and applies only pending migrations. Keep `.dev.vars`, your lockfile and the project folder.

Open the URL printed by the terminal and go to `/shop`. Try a list, start a trip, refresh the page and confirm your current location to resume. Use Help to see request status; a locally signed-in staff member can accept/complete it at `/activity`.

If startup fails, run `pnpm doctor` and share that output plus the full error. The earlier Windows `ECONNRESET` has not been diagnosed from the screenshot alone.

Production member/staff sign-in must be configured and reviewed before deployment. Read [authentication requirements](docs/authentication.md). Real indoor positioning remains disabled until a surveyed map and reliable location source are validated.

## Roadmap and shared development

Read [SOFTWARE_ROADMAP.md](SOFTWARE_ROADMAP.md) for completed work, priorities,
acceptance criteria and pilot gates. Follow [GITHUB_SETUP.md](GITHUB_SETUP.md) to
create a private repository and invite your teammate; use
[CONTRIBUTING.md](CONTRIBUTING.md) for daily collaboration.

## Run your own copy

1. Clone your repository, or extract a full source export, and open the folder containing `package.json` in your editor.
2. Use Node.js **24.x**. The project's minimum is 22.13, but the included checks
   use modern Node TypeScript and SQLite support.
3. Open a terminal in the folder containing `package.json`:

```sh
npx --yes pnpm@11.25.0 install --frozen-lockfile
node scripts/setup-local.mjs
npm run dev
```

Open the address printed in the terminal, normally **http://localhost:5173**.
Keep the terminal running. Press Ctrl+C to stop the website. On later visits,
run `npm run dev`; rerun the setup command when new database migrations arrive.

On Windows, if PowerShell blocks npm/npx scripts, use `npm.cmd` and `npx.cmd`
with the same arguments, or use Command Prompt. Do not change execution policy.
Installation needs internet access. Use the supplied pnpm version and lockfile;
do not use the original starter's Bash installation helper on Windows.

## Try guest and administrator features

- Open **/shop** for a private guest list without signing in.
- Open **/account**, then choose **Sign in with ChatGPT**. In the local development
  server only, this simulates an account named Seedy (`seedy@sites.test`). It does
  not contact or require your real ChatGPT account.
- The setup helper creates an ignored `.dev.vars` file with that local demo email
  in `SMARTKART_ADMIN_EMAILS`. The local account can use the dashboard and edit
  products. An existing `.dev.vars` file is preserved.
- In the staff **Store workspace**, open **Products** to edit products and locations, archive products, or import
  CSV data. Download the example CSV, select a file, validate it, review the
  changes, then confirm the import.
- Open **My lists** for named lists, quantities, repeat trips and the
  explicit guest-list copy option. Guest and member lists remain separate.
- Sign out from **Account** to return to anonymous shopping. The portable
  development server supplies one mock identity; isolation of multiple accounts
  is covered by the automated checks.

If local administrator controls are missing, check that `.dev.vars` contains
`SMARTKART_ADMIN_EMAILS=seedy@sites.test`, restart `npm run dev`, and sign in again.
Local authentication works only on localhost/loopback. It is not a public login
service and is not included in the production build.

The ZIP contains no account credentials or database contents. The setup helper
creates only this copy's local database, applies migrations once, and preserves
existing records on repeat runs. The first request seeds 480 demo products.

## Where to edit

| Feature | Source |
| --- | --- |
| Shared shell and staff dashboard | `components/smartkart-app.tsx` |
| Shopper list, search and navigation views | `components/shopper-experience.tsx` |
| Moving route, turns and position source | `lib/navigation.ts`, `hooks/use-navigation.ts`, `lib/store-location.json` |
| Product editor and CSV review | `components/catalogue-view.tsx` |
| Saved lists and quantities | `components/lists-view.tsx` |
| Account and team screens | `components/account-views.tsx` |
| CSV rules and product validation | `lib/products.ts` |
| Product and list persistence | `db/catalogue.ts`, `db/lists.ts` |
| Authentication, ownership and staff permissions | `db/context.ts`, `db/foundation.ts` |
| API endpoints | `app/api/` |
| Database schema and migrations | `db/schema.ts`, `drizzle/` |
| 3D store, controls and fallback | `components/store-scene.ts`, `components/interactive-store.tsx`, `components/software-renderer.ts` |
| 2D map and route algorithms | `components/store-map.tsx`, `lib/map.ts` |
| Catalogue seed and attribution | `lib/catalogue.json`, `lib/catalogue-source.json` |
| Design and responsive styles | `app/shopper.css`, `app/redesign.css`, `app/catalogue.css`, `app/accounts.css`, `app/globals.css` |

The catalogue JSON is an initial seed. To change an already seeded local database,
use the Products screen or CSV import. Editing the seed alone will not overwrite
saved product records. Preserve the native same-tab links when changing navigation.

## Checks and production build

```sh
npx --yes pnpm@11.25.0 exec tsc --noEmit --incremental false
node scripts/check-map.mjs
node scripts/check-navigation.mjs
node scripts/check-accounts.mjs
node scripts/check-catalogue-lists.mjs
npm run build
node scripts/check-http.mjs
```

Checks use isolated test databases, not the hosted SmartKart database. `check-http`
requires an existing build and tests the compiled Worker with disposable data.
After building, `npm start` previews the compiled Worker locally; it does not
simulate sign-in. Use `npm run dev` to try the local administrator.

If a local database error appears, stop the server, rerun the setup helper and
restart it. Do not delete your database just to apply a new migration.

## Independent editing and deployment

This copy has **no access to the original website or database**. The original Site
ID was removed from its hosting manifest. Every teammate can edit a separate copy
and publish it using their own hosting and database configuration. Read
`TEAM_WORKFLOW.md` for sharing code and continuing through another account.

Mock local sign-in is not a production identity provider. A new hosted Site needs
its own supported sign-in setup, owner allowlist and access policy. Never deploy
the local demo email allowlist as your real administrator configuration.

## Demo boundaries

The floor plan is synthetic; prices are demo references. Hardware and sensor signals remain simulated. Position sources are explicitly
labelled; real indoor positioning is not enabled. Hosted real-account sign-in,
desktop visual checks and actual-phone testing were not completed for this update. `docs/catalogue-and-lists.md` explains the
implemented safeguards and remaining work.

The supplied catalogue derives from a CC BY-NC-SA 4.0 dataset. Preserve attribution
when sharing; replace it with authorised retailer data before commercial use.
See `SMARTKART_README.md` and `lib/catalogue-source.json`.
