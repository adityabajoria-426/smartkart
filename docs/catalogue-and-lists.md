# Catalogue and private shopping lists

## Use the website

- Open **Products** as staff or administrator to add, edit or archive products. ID is permanent once created. Archived products remain visible in saved lists but are excluded from shopping routes.
- Use **Import CSV → Download example CSV → Choose file → Validate file**. Review additions, updates and row errors, then confirm the import. Nothing is saved during validation. Imports update matching IDs and add new IDs; missing rows are never deleted.
- **Export CSV** exports the current catalogue, including archived records. Reference prices are in INR; imports require ordinary decimal numbers, without currency symbols or thousands separators.
- Aisles must match the concept map (A01–A24). Shelf labels describe positions within a department; the current navigation graph routes to that department, not to an exact shelf coordinate.
- Search supports product names, IDs, brands, categories and aliases. Separate aliases with `|`; Hindi and Gujarati text is supported.
- Open **My shopping lists** to manage your private lists and quantities. Members can keep up to 20 named lists, duplicate a list for another trip, reset checkmarks, rename lists, and delete extra lists. The default list remains available.
- **Copy guest list** explicitly copies the unexpired guest list from the current browser into a new member list. The original guest list is retained. Guest access still requires no registration.

## Data and validation

Migration `0002_brief_puppet_master.sql` adds the catalogue, catalogue revision and active-list selection tables, and replaces the one-list-per-owner index. Earlier migrations are unchanged. The legacy workspace snapshot is retained.

The initial 480-product seed is inserted once, separately from schema migrations. Later visits never overwrite staff edits. Original dataset attribution is preserved on existing rows. New manual and CSV rows identify their demo source separately. Prices are stored as integer paise.

Catalogue writes require a server-resolved staff/admin identity. CSV validation runs again when committing. Each import is one transactional batch with a revision guard, audit event and request receipt. Stale writes and changed request-ID reuse are rejected. CSV exports escape spreadsheet formulas.

List reads and writes enforce ownership; staff roles do not grant access to other shoppers' lists. Copies, quantities, checkmark resets, deletes and default-list selection persist in the database. List mutations use revision checks and transactional guards. Guest-to-member copying requires the valid guest session token in the same browser.

## Verification

```sh
node --experimental-strip-types scripts/check-accounts.mjs
node --experimental-strip-types scripts/check-map.mjs
node --experimental-strip-types scripts/check-catalogue-lists.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
```

The new SQL checks cover seed preservation, catalogue permissions, update conflicts, provenance, all 480 rows through CSV export/import, multiline/Unicode values, duplicate IDs, invalid prices and aisles, formula escaping, list privacy, copies, quantities, reset, deletion, replay, guest copying, list limits, and foreign keys. Run the project build before deploying. After building, `node scripts/check-http.mjs` tests the compiled Worker with an isolated temporary D1 database. This verifies actual HTTP handlers, authorization, CSRF checks, CSV validation without writes, import commits, guest isolation, quantities, member-list persistence, exports and server-rendered pages. It does not test hosted sign-in or visual browser interactions.

## Still outside this phase

The site remains a private software demonstration with simulated hardware. A hosted real-account login/logout check and visual browser checks are still required. The map remains synthetic. Multiple product locations, map editing/versioning, aisle QR pages, capacity-aware return routing, live device updates, controller integration, session cleanup, rate limiting, backups/restore and monitoring remain future work. A real store plan and physical sensor verification are needed before a store pilot.
