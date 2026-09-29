# SmartKart software roadmap

**Current update:** v2.4 · **Updated:** 30 September 2026 · **Status:** working software demo; not yet a real-store pilot.

This roadmap distinguishes implemented software from unverified behaviour and future work. It is based on the source identified in `EXPORT_INFO.json`. Future tasks below are planned, not shipped. No supermarket partner, measured branch plan or connected dock is currently assumed.

## Product boundaries

- SmartKart provides trolley access, verified returns, shopping assistance and store operations.
- Keep Guest, Member and Staff-assisted modes. No deposit, compulsory customer app, billing integration or payment system is required.
- Keep entrance pickup and exit return stations. The current demo has five trolleys and five bays: three entrance bays and two exit bays.
- RFID identifies a trolley at a reader; it does not establish continuous indoor location. Show confirmed events, manually selected positions or aisle QR positions accurately.
- The card-retention mechanism is discarded. Do not reintroduce it.
- Guest operation requires a supervised store process and indoor return point. Software does not eliminate physical trolley redistribution.
- Keep the original hosted site private. Team development uses this separate repository and local or separately hosted copies.

## v2.4 work completed in source

- [x] Ignore unsigned platform identity headers; verify signed local assertions and configured Access application JWTs.
- [x] Shared API/state hook with cancellation, response tickets, list/store revisions and serialized mutations.
- [x] Catalogue revision reuse and conditional responses; defer 3D, staff workflows and analytics.
- [x] Bounded operational snapshots, accurate database totals and indexed cursor history.
- [x] Paused trip restoration scoped to list/map, ranked multiword/alias/typo search and more-results control.
- [x] Private shopper help status, exclusive task acceptance and assignee-only completion.
- [x] Browser workflow suite, startup diagnostics and Windows CI job.
- [ ] Run the updated CI on GitHub and review with the teammate; no push/merge is performed by this package.
- [ ] Configure production identity, check direct-origin access/logout and plan any account migration.
- [ ] Validate on real phones and reproduce the previous Windows connection reset if it recurs.
- [ ] Survey/calibrate a real branch and validate indoor positioning before enabling live tracking.

See [current verification evidence](docs/v2.4-verification.md) and [implementation notes](docs/reliability-v2.4.md). The v2.3 verification narrative below is historical.

## 1. Current baseline

| Area | Implemented through v2.4 | Remaining boundary |
| --- | --- | --- |
| Dashboard | Responsive operations screens, light/dark appearance, activity, tasks, analytics, alerts and maintenance | Operational data and hardware events are demo records |
| Shopper experience | Shop/My lists/Help/Account menu, one product/aisle search, List/Navigation views, next item, large controls and 2D default | Browser workflows tested; actual-phone visual/touch verification pending; stock is not connected |
| Navigation | Position-based next-leg routes, turns/distances, manual location, labelled demo walk, stale/accuracy handling and gated browser adapter; 24 departments and closure detours | Synthetic map; surveyed calibration and reliable indoor location source required; no real tracking enabled |
| Trolleys | Simulated issue, five-condition return, timed dwell and duplicate/conflict protection | No physical lock or sensor connection |
| Accounts | Guest sessions, verified configurable member sign-in, member/staff/admin roles, server permission checks | Real hosted account sign-in/logout still needs verification |
| Storage | Structured records, migrations, preserved legacy snapshot, transactional writes and receipts | Retention jobs, backup/restore and production monitoring remain |
| Catalogue | 480-product seed, staff add/edit/archive, aliases, price and aisle/shelf editing, CSV validation/import/export | One primary location per product; shelf label is not a precise route coordinate |
| Lists | Private guest/member lists, up to 20 named member lists, quantities, copies, resets and explicit guest-list copying | Cross-device and visual account flows still need manual verification |
| Collaboration | Portable source, local setup, roadmap, contribution guide, issue/PR templates and GitHub CI | v2.4 must be uploaded as a feature branch, pass CI and receive teammate review |

### Verification already completed

The source passed TypeScript, production build, route checks, SQLite account/database checks, catalogue/list checks and compiled-Worker HTTP tests. The portable export built successfully and its three migrations applied, including a repeat setup without reapplying them. Tests covered ownership, permissions, stale writes, transactional rollback, duplicate requests, CSV round-trips and page rendering.

The v2.3 navigation checks additionally cover moving positions, coordinate conversion,
accuracy/staleness rejection, turns, arrivals, closed paths and route deviation.
The new update was type-checked, built and tested with an isolated compiled Worker.

**Still unverified for v2.3:** interactive desktop rendering, screen-reader use,
actual-phone layout/tapping, real browser geolocation and indoor hardware. Browser
preview access was blocked in the development environment. Local setup and baseline
CI were previously confirmed by the project owner; the v2.3 changes have not run
on GitHub. Hosted real-account login/logout and macOS execution remain unverified.
See [navigation notes](docs/live-navigation.md) for the device test checklist.

## 2. Milestones and priorities

P0 = next work or a release blocker. P1 = required for a credible pilot. P2 = later improvement. No dates or completion estimates are promised until owners and availability are agreed. The wider proposal's 16-week envelope, including a four-week store trial, remains a planning assumption; the trial cannot begin without a host store.

| Milestone | Priority | Deliverable | Needs store data? | Needs hardware? |
| --- | --- | --- | --- | --- |
| M1: Verify the current release | P0 | Manual account, navigation, mobile and access tests; reproducible team setup | No | No |
| M2: Make the demo configurable | P1 | Map editor, product-location management, QR position pages and return-bay routing | No for synthetic fixtures; yes for a real branch | No |
| M3: Strengthen operations and reliability | P1 | Freshness states, task assignment, reporting, retention, monitoring and recovery | No for implementation and simulated tests | No |
| M4: Build the device simulator and contract | P1 | Authenticated event ingestion, commands, acknowledgements and offline replay tests | No | No for simulation |
| M5: Validate one dock, then five | P0 before physical use | Actual release/removal/return verification, restarts and failures | No for bench testing | Yes |
| M6: Configure and trial a real store | P0 before pilot launch | Surveyed layout, authorised catalogue, staff process and supervised trial | Yes | Yes |

M2–M4 can be developed using the existing concept store. Complete M1 first so new features do not hide existing account or UI failures.

## 3. Backlog that can start without a supermarket

| ID | Priority | Task | Acceptance criteria |
| --- | --- | --- | --- |
| QA-01 | P0 | Verify hosted authentication using authorised accounts on a separate test site | Sign-in, sign-out, guest/member switching and role removal behave correctly; no shopper can read another shopper's list |
| QA-02 | P0 | Exercise desktop/mobile workflows | Ordinary same-tab clicks, Back, dialogs, CSV errors, saving, reload and route updates work; no essential control is clipped |
| QA-03 | P0 | Reproduce team setup | A fresh clone installs from the lockfile, applies migrations and starts; CI passes in the actual GitHub repository |
| REL-01 | P0 | Make stale and failed requests visible | Loading/error/retry states retain drafts; last successful update is visible; stale responses do not overwrite newer saves |
| MAP-01 | P1 | Versioned map administration | Draft and published layouts are separate; validate units, bounds, connections, fixture intersections and reachable entrance/checkout/exit paths; allow rollback |
| MAP-02 | P1 | Individual walkway closures | Staff can close/reopen specific edges with a reason; every affected route recomputes or reports unreachable destinations |
| CAT-01 | P1 | Multiple product locations | Support primary/secondary locations tied to a map version; prevent links to invalid aisles; preserve location update history |
| QR-01 | P1 | Aisle QR pages | A valid QR selects an explicit mapped start position; show where it came from; invalid or outdated map links get a useful error |
| QR-02 | P1 | Trolley/session pairing | A trolley QR identifies the trolley; pairing is authorised and conflict-checked; a public QR alone never grants physical unlock authority |
| NAV-02 | P0 before live positioning | Surveyed map and reliable indoor source | Replace the synthetic map, register its origin/bearing, test adjacent aisles and turns on real devices, reject uncertain/stale positions; do not enable for shoppers until demonstrated |
| NAV-01 | P1 | Capacity-aware return recommendation | Choose a reachable, serviceable bay with space; exclude offline/isolated/stale bays; recheck availability and provide a staffed fallback when none are usable |
| OPS-01 | P1 | Staff assignment and redistribution | Assign tasks to enrolled staff; generate threshold-based redistribution requests without duplicates; record actual confirmed movements |
| OPS-02 | P1 | Contextual help and alert lifecycle | Include shopper-selected aisle and authorised trolley/session context; record acknowledgement, owner, resolution and timestamps |
| LIVE-01 | P1 | Timely updates and freshness | Choose a transport supported by the hosting environment, retain a polling fallback, reconnect without duplicated events and label stale/unknown states |
| DATA-01 | P1 | Retention and session cleanup | Define retention periods before deleting records; batch cleanup of expired guest data respects foreign keys and preserves operational records that must remain |
| REL-02 | P1 | Rate limits and request bounds | Limit abusive request bursts and oversized imports; distinguish safe retries from new operations; return actionable errors |
| REL-03 | P1 | Monitoring and backup/restore | Log failures with correlation IDs and without secrets; restore a test backup into an independent environment and verify data integrity |
| REP-01 | P1 | Pilot reporting | Report availability, empty-station periods, return failures, response times and collection effort using defined denominators; label simulated reports clearly |
| A11Y-01 | P1 | Accessibility and languages | Keyboard/focus/screen-reader checks, larger text, reduced motion and useful 2D alternatives; review Hindi/Gujarati UI translations with a fluent reader |
| PERF-01 | P2 | Measure and improve load time | Record baseline bundle, 3D and route performance on a modest phone; optimise measured bottlenecks; retain the software-rendered fallback |
| MEMBER-01 | P2 | Optional member conveniences | Consider opt-in reminders/offers only after core access and privacy workflows are verified; trolley access stays available to guests |

QR generation and map editing are software tasks, but printed QR placement and accurate real-store directions require a surveyed branch. Unicode search aliases already work; this does not mean the UI is translated.

## 4. Device integration: simulate first

| ID | Deliverable | Evidence required |
| --- | --- | --- |
| DEV-01 | Versioned device/event contract | Define device, bay, trolley and session IDs; event ID; boot ID and sequence; observed/received times; event type and sensor values |
| DEV-02 | Device registration and authentication | Register/revoke controllers, rotate credentials and reject unregistered devices; do not expose credentials in QR codes or frontend code |
| DEV-03 | Command lifecycle | Track requested, acknowledged, completed, timed-out and rejected commands; confirmation depends on a corresponding physical observation |
| DEV-04 | Repeatable dock emulator | Run five simulated controllers with duplicates, missing/out-of-order events, restarts, sensor disagreement and disconnections |
| DEV-05 | Offline bridge and reconciliation | Queue durable events locally; synchronise without duplicate sessions or false availability; mark uncertain state instead of assuming success |

The emulator can be built now. Its passing tests do not validate ESP32 wiring, mechanical latching or safe physical behaviour.

For real return confirmation, preserve all five conditions: correct trolley identity tied to an active issue; full insertion/presence; secured latch feedback; stable sensor dwell; and a single committed session closure. A three-second UI timer alone is not physical sensor verification. Actual release must be confirmed by real removal/presence events.

## 5. Work that requires external inputs

| Input | Needed for | What can be prepared now |
| --- | --- | --- |
| Measured store plan and approved routes | Accurate aisle navigation, clearances, restricted areas and QR placement | Map schema, editor, validators and synthetic layouts |
| Retailer-authorised products, stock/location feeds and update process | Real catalogue and reliable location freshness | CSV contracts, validation, aliases and sample imports |
| One working dock and controller | Physical release, removal, return, power-loss and reboot testing | Device protocol, server handlers and emulator |
| All five docks and trolleys | Multi-bay issue/return and redistribution trials | Concurrency and capacity simulations |
| Host store staff and approved operating process | Supervised guest handling, help escalation and pilot delivery | Training checklist, task workflows and report definitions |
| Chosen production identity service and credentials, if replacing platform sign-in | Real customer/staff authentication beyond the current hosting model | Role rules, identity boundary and test cases |

## 6. Release gates

**Demo release gate:** CI passes; browser workflows and hosted accounts are verified; non-commercial demo data and synthetic map are clearly identified; no critical privacy or data-loss defects remain.

**Bench integration gate:** one dock passes authenticated issue/return, duplicate events, disconnect, sensor disagreement, restart and power-failure scenarios with the hardware team. Expand to five only after single-dock behaviour is repeatable.

**Store pilot gate:** real plan and catalogue are approved; operational roles and guest supervision are agreed; all five bays are tested; backups can be restored; staff can respond to faults; launch/rollback ownership is assigned. Run the supervised entrance-to-exit trial before claiming pilot readiness.

## 7. First team work cycle

1. Apply v2.4 on its feature branch in the private repository; ensure the intended collaborator has accepted the invitation and can reproduce local setup.
2. Create issues QA-01, QA-02 and QA-03 using the templates. Assign one owner and one reviewer per issue.
3. Record manual test evidence and resolve failures before expanding features.
4. Take NAV-02 with a real store and chosen phone/trolley location source when available; use the labelled demo meanwhile. Continue REL-01 and device-contract tasks independently.
5. Demonstrate each completed slice and update this roadmap in the same pull request.

Owners and due dates are intentionally unassigned. Suggested work areas are frontend/accessibility, backend/data, map/routing and integration/QA; two people can share these responsibilities without working simultaneously on the same file.

## 8. Definition of done and maintenance

A task is complete when the behaviour and error states work, permission boundaries are checked, migrations preserve data, the relevant tests pass, and another teammate has reviewed the result. Add screenshots for UI changes and record any manual check that is still unverified. Do not mark a feature complete solely because its screen exists.

Create a GitHub issue for each selected ID. Use Backlog → Ready → In progress → Review → Done; add Blocked when an input is missing. Update this document's date, status, evidence and next task when a milestone changes. Keep the archived v2.2 baseline separate from later claims of implementation.
