# v2.4 reliability changes and verification

## Requests and state

`hooks/use-workspace.ts` owns polling, mutations, catalogue state and errors. Requests time out after 15 seconds. A new request or mutation invalidates older response tickets and aborts the previous background fetch. Per-list and store revisions prevent older snapshots from replacing accepted state. Mutations are serialized with an immediate guard, including named-list selection, shopper-mode switching and catalogue saves. Unmount invalidates pending work. Hidden tabs stop polling; visible/online events refresh the workspace.

After a failed or timed-out mutation, the app refreshes current state. A timeout is an uncertain outcome: inspect the current list/request status before submitting a new action. Request receipts protect replayed request IDs on the server; the app does not automatically retry a mutation with a new ID.

State responses include the catalogue revision. The client fetches products only at initial load or when that revision changes. The catalogue endpoint also supports ETag/304. Requests are private; shopper and staff responses never enter a shared public cache.

## Smaller views and bounded history

3D is behind a deferred component and loads when requested. Staff workflows and analytics have separate deferred modules. The shared shell no longer owns polling, list mutations, catalogue writes, the task queue or the help dialog.

Operations snapshots contain active sessions plus 50 recent returns, up to 50 open tasks and 25 completed tasks. The task queue shows the oldest open tasks first within its bounded selection; the history panel can browse every request. Mutations explicitly include the requested record even if it is outside the current page. Database aggregate counts keep analytics and open-request totals accurate. History uses 25-row cursor pages with a timestamp/ID tie-breaker, with indexes added in migration 0003. A loaded-sessions export is labelled as such; it is not a full-history export.

Shopper responses contain only the current shopper's data, with open requests prioritised and recent history limited to 25 rows. Up to three concurrent help requests are allowed per shopper. Request status progresses from Waiting for staff to Staff accepted to Completed. Accepting is exclusive; only the accepting staff member can complete the task. Assignment, creation/update time and operational audit events are persisted. Reassignment/escalation is still future work.

## Interrupted trips and search

An active trip is saved in the tab's session storage, keyed to the private list and map version. It expires after two hours. Restoring never resumes automatic motion or phone tracking: the shopper must confirm a current location. End point, accessibility choice and List/Navigation view are restored. Logout clears local trip records. Cleared browser storage or an expired guest session cannot recover a guest trip.

Search supports multiple words, aliases, accent-insensitive matching, prefix matches and small spelling errors. Results are ranked, counted and shown eight at a time with Show more. Stock remains explicitly unconnected.

## Startup and tests

The environment bootstrap runs before the framework starts. Tool state and disabled remote metadata fetch defaults are set consistently. `pnpm doctor` reports versions, writable runtime storage, whether local configuration exists and whether a chosen port is available; it does not print credentials. `pnpm doctor 5174` checks a different port.

`ECONNRESET` alone does not establish a root cause. The earlier Windows failure was not reproduced here. Do not delete dependencies/database, disable TLS or kill unrelated Node processes on that evidence. Capture the diagnostic report and the complete stack with:

```sh
pnpm doctor
node --trace-uncaught scripts/run-framework.mjs dev
```

CI now includes Linux browser workflows and a separate Windows startup job. Startup tests copy the working source into an isolated path containing spaces, link the installed dependencies, create a disposable D1 database and terminate only their own server process tree. They do not use the developer's secrets or database.

```sh
pnpm test:logic
node scripts/check-map.mjs
node scripts/check-navigation.mjs
node scripts/check-accounts.mjs
node scripts/check-catalogue-lists.mjs
pnpm exec tsc --noEmit --incremental false
pnpm build
node scripts/check-http.mjs
pnpm test:startup
pnpm exec playwright install chromium
pnpm test:browser
```

Browser checks exercise mobile search/add/quantity/check-off, an intentionally delayed stale refresh, catalogue reuse, deferred modules, tap sizes, trip recovery, and a separate desktop staff context accepting/completing a shopper's help request. CI retains screenshots and startup diagnostics for seven days. A browser viewport is not an actual-phone test.

Before production, verify the configured identity provider on the target host. Windows CI must run in your repository. Actual-phone accessibility, unreliable Wi-Fi, screen readers, real map calibration and a physical indoor-positioning trial remain required. No automatic indoor location or physical trolley control is claimed.

References: [React effect cleanup](https://react.dev/reference/react/useEffect), [React lazy](https://react.dev/reference/react/lazy).
