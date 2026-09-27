# SmartKart v2.2 — start here

This is the latest editable source: the 3D/2D dashboard, same-tab navigation fix,
private shopper accounts and lists, product administration, CSV import/export,
and the current database migrations. Exported 27 September 2026 (India time).

## Roadmap and shared development

Read [SOFTWARE_ROADMAP.md](SOFTWARE_ROADMAP.md) for completed work, priorities,
acceptance criteria and pilot gates. Follow [GITHUB_SETUP.md](GITHUB_SETUP.md) to
create a private repository and invite your teammate; use
[CONTRIBUTING.md](CONTRIBUTING.md) for daily collaboration.

## Run your own copy

1. Extract the ZIP and open the **SmartKart** folder in VS Code or another editor.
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
- Open **Products** to edit products and locations, archive products, or import
  CSV data. Download the example CSV, select a file, validate it, review the
  changes, then confirm the import.
- Open **My shopping lists** for named lists, quantities, repeat trips and the
  explicit guest-list copy option. Guest and member lists remain separate.
- Sign out from **My account** to return to anonymous shopping. The portable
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
| Main dashboard, navigation and shopping companion | `components/smartkart-app.tsx` |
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
| Design and responsive styles | `app/redesign.css`, `app/catalogue.css`, `app/accounts.css`, `app/globals.css` |

The catalogue JSON is an initial seed. To change an already seeded local database,
use the Products screen or CSV import. Editing the seed alone will not overwrite
saved product records. Preserve the native same-tab links when changing navigation.

## Checks and production build

```sh
npx --yes pnpm@11.25.0 exec tsc --noEmit --incremental false
node scripts/check-map.mjs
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

The floor plan is synthetic; prices are demo references. Hardware, sensor signals
and trolley positioning remain simulated. Real hosted sign-in and visual checks
were not completed for this release. `docs/catalogue-and-lists.md` explains the
implemented safeguards and remaining work.

The supplied catalogue derives from a CC BY-NC-SA 4.0 dataset. Preserve attribution
when sharing; replace it with authorised retailer data before commercial use.
See `SMARTKART_README.md` and `lib/catalogue-source.json`.
