# Shopper navigation in v2.3

## What is implemented

The shopper menu is **Shop, My lists, Help, Account**. Staff enter their separate
workspace through **Store workspace**. Existing server permissions still apply.
Walkway closure controls are in staff **Maintenance**.

`/shop` starts with “What do you need today?” and one product/aisle search.
Results show a name, aisle, shelf and Add action. **Stock is not connected**;
catalogue presence must not be described as confirmed in-store availability.
List view and Navigation view both identify the next product and aisle. The
navigation view defaults to a high-contrast 2D map; 3D is an optional overview.
Check-off and quantity controls have 44-pixel touch targets.

The moving navigator recalculates the next leg from a position along a legal
walkway. It updates the next turn and remaining distance, keeps the current
destination until its items are collected, then selects the nearest remaining
reachable aisle. Closed or inaccessible edges are excluded. Missing, stale,
out-of-bounds or inaccurate phone readings pause guidance; an invalid browser
position is hidden. This is not a complete Google Maps equivalent.

## Position sources

| Mode | What the dot means | Ready now? |
| --- | --- | --- |
| Selected position | The entrance or aisle the shopper explicitly selected | Yes; update it when moving |
| Demo walk | A simulated position advancing along the route | Yes; labelled as a demo |
| Phone location | A browser geolocation reading transformed into surveyed map coordinates | Adapter implemented; disabled until calibration and physical validation |

The app does not infer a person's position from a shopping list or a trolley ID.
RFID at a dock does not provide continuous indoor tracking. BLE, UWB, Wi-Fi
positioning, native sensors, QR scanning and trolley-mounted trackers are not
integrated in this release. Navigation state resets to Entrance on a full page
reload; the saved shopping list is retained separately.

The app keeps position readings in the current browser component. This release
does not send coordinates to the SmartKart API or store a location history.
The browser/operating-system location provider has its own handling of location.

## Try moving guidance now

1. Open `/shop`, search for products and add items from at least two aisles.
2. Confirm **Starting from: Entrance**, or choose **Update my location**.
3. Choose **Start shopping**. The 2D map highlights the next destination.
4. Open **Demo walk & route options**, then **Play demo walk**. The dot, next-turn
   instruction and distance update every second. **Move 2 m in demo** advances
   one step. The demo pauses at the destination.
5. Check off the products you picked up. The next stop updates; play the demo
   again to continue. After the last item, the route leads to checkout or the
   selected exit.
6. Pause and select a different aisle with **Update my location**. The route
   recomputes from that location. This is a manual correction, not detection.

Distances are calculated from the synthetic map, not a real branch survey.
Routing ends at an aisle node, not an exact individual shelf coordinate.
The full-walk estimate uses the existing route planner; the next-leg navigator
keeps its current stop and may choose a different overall order after changes.
Without a reliable heading, left/right instructions assume travel in the shown
route direction; they do not know which way the shopper is facing.

## Enabling a real location source

Do not enable phone tracking against the bundled concept floor plan. First
survey the real store, replace its fixtures and walkways in `lib/map.ts`, validate
clearances/connectivity, assign a new map version, and test the map with staff.
Then supply `lib/store-location.json` with `enabled: true` and a calibration:

| Field | Meaning |
| --- | --- |
| `calibration.mapVersion` | Exact `MAP_META.version` of the surveyed map |
| `calibration.origin.latitude` | Measured latitude of map point `(0, 0)` |
| `calibration.origin.longitude` | Measured longitude of map point `(0, 0)` |
| `calibration.xAxisBearingDegrees` | True compass bearing of the positive map x axis; 90 means east |
| `calibration.maxAccuracyMeters` | Allowed reported accuracy radius, greater than 0 and no more than 3 |

Map coordinates are metres; positive y lies clockwise from positive x. The
transform approximates a flat local area and does not support polar stores or
multiple floors. No fictional coordinates are supplied as working defaults.

The browser adapter uses `watchPosition`, asks for high accuracy, accepts no
cached fix, and has a 10-second request timeout. Phone fixes older than 12 seconds
pause guidance. Rejected permissions, unavailable signals and timeouts have
visible recovery controls. **Retry phone location** restarts the watch.
Real devices need HTTPS; localhost is allowed for local development. A plain
HTTP LAN address on a phone is not sufficient for this location feature.

A reported accuracy within 3 m is a software filter, not a guarantee that the
correct aisle can be identified. Browser position and heading support vary.
GPS may be inadequate indoors. Conduct real walking tests at adjacent aisles,
turns, entrances and checkout before enabling the feature for shoppers. If it
cannot distinguish those positions, use a calibrated indoor location system
and add an authenticated adapter rather than loosening the threshold.

Primary API references:
- [MDN: watchPosition](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/watchPosition)
- [MDN: accuracy](https://developer.mozilla.org/en-US/docs/Web/API/GeolocationCoordinates/accuracy)

## Verification and remaining work

`node scripts/check-navigation.mjs` checks coordinate conversion, heading zero,
invalid calibration, stale/inaccurate readings, fixture rejection, closed and
accessible paths, turns, arrivals, route deviation and a complete simulated walk.
Existing map, account, catalogue/list and compiled-Worker checks remain in CI.

Production build and automated checks passed locally on Linux. The browser
preview could not reach this local runtime, so **visual rendering, interactive
desktop behaviour, screen-reader use and real-phone tapping remain unverified**.
No real GPS or indoor hardware test has been completed.

Before merging, test on an actual phone and desktop:

- At 360–430 px widths, verify search, next item, Start shopping, map and location
  dialog fit without horizontal page scrolling; check portrait and landscape.
- Add a product, change quantity, collect it and reload; confirm saved values.
- Switch List/Navigation, select 2D/3D, zoom, choose a different start, and walk
  the labelled demo through a turn and arrival.
- Confirm that Start shopping is easy to find above the list on narrow screens.
- Confirm Help, My lists, Account, Back navigation and staff workspace links.
- Check dark appearance, keyboard focus, 200% text zoom and screen-reader labels.
- In the local staff account, close the demo walkway in Maintenance and verify
  the updated shopper route after its next state refresh (up to 20 seconds).
- Keep phone tracking disabled until the surveyed-map and accuracy gate passes.

Record actual results in the pull request. Automated checks do not substitute
for these device checks.
