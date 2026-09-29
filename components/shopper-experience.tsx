"use client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useNavigation } from "@/hooks/use-navigation";
import { useTripRecovery } from "@/hooks/use-trip-recovery";
import type { Viewer } from "@/lib/access";
import { AISLES } from "@/lib/map";
import { closestNode, metres, previewJourney } from "@/lib/navigation";
import { normalizeSearch, searchProducts } from "@/lib/product-search";
import type { Product } from "@/lib/products";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Box,
  Check,
  CheckCircle2,
  CornerUpLeft,
  CornerUpRight,
  Footprints,
  Headphones,
  List,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Search,
  ShoppingBasket,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DeferredStore as InteractiveStore } from "./deferred-store";
import { StoreMap } from "./store-map";

type Item = Product & { checked: boolean; quantity: number };
type Props = {
  products: Product[];
  list: Item[];
  viewer: Viewer;
  closed: string[];
  busy: boolean;
  act: (action: string, values?: Record<string, unknown>) => Promise<boolean>;
  onHelp: () => void;
  initialNavigation?: boolean;
  initialAisle?: string;
};
export function ShopperExperience({
  products,
  list,
  viewer,
  closed,
  busy,
  act,
  onHelp,
  initialNavigation = false,
  initialAisle,
}: Props) {
  const [view, setView] = useState<"list" | "navigation">(
    initialNavigation ? "navigation" : "list",
  );
  const [searchLimit, setSearchLimit] = useState(8);
  const [search, setSearch] = useState(""),
    [locationOpen, setLocationOpen] = useState(false),
    [locationNode, setLocationNode] = useState("entrance");
  const [end, setEnd] = useState("checkout"),
    [accessible, setAccessible] = useState(false),
    [threeD, setThreeD] = useState(false),
    [follow, setFollow] = useState(true);
  const [explore, setExplore] = useState<string | null>(null);
  const pending = list.filter((p) => !p.checked && p.active),
    collected = list.filter((p) => p.checked).length;
  const targets = useMemo(
    () =>
      explore
        ? [explore]
        : [
            ...new Set(
              pending.map((p) => AISLES.find((a) => a.id === p.aisle)!.node),
            ),
          ],
    [explore, pending.map((p) => p.aisle).join("|")],
  );
  const nav = useNavigation(targets, end, closed, accessible);
  useTripRecovery(
    viewer.listId,
    {
      fix: nav.fix,
      active: nav.active,
      recovered: nav.recovered,
      end,
      accessible,
      view,
    },
    (trip) => {
      nav.restore(trip.fix);
      setEnd(trip.end);
      setAccessible(trip.accessible);
      setView(trip.view);
    },
  );
  useEffect(() => setSearchLimit(8), [search]);
  const nextAisle = AISLES.find((a) => a.node === nav.next),
    nextItems = pending.filter((p) => p.aisle === nextAisle?.id);
  const nextName =
    nextItems[0]?.name ??
    nextAisle?.name ??
    (end === "exit" ? "SmartKart exit" : "Checkout");
  const nextDetail = nextAisle
    ? `Aisle ${nextAisle.id}${nextItems[0] ? ` · Shelf ${nextItems[0].shelf}` : ""}`
    : "Pay at the store counter as usual";
  const currentNode = closestNode(nav.fix),
    hereAisle = AISLES.find((a) => a.node === currentNode);
  const hereLabel =
    currentNode === "entrance"
      ? "Entrance"
      : currentNode === "checkout"
        ? "Checkout"
        : currentNode === "exit"
          ? "Exit"
          : hereAisle
            ? `${hereAisle.id} · ${hereAisle.name}`
            : "Selected walkway";
  const sourceLabel =
    nav.fix.source === "browser"
      ? nav.problem
        ? "Phone location unavailable"
        : "Phone location"
      : nav.fix.source === "simulation"
        ? "Demo walk · simulated position"
        : "Selected position · manual";
  const matches = useMemo(
    () => searchProducts(products, search),
    [products, search],
  );
  const results = matches.slice(0, searchLimit);
  const aisleResults = search.trim()
    ? AISLES.filter((a) =>
        normalizeSearch(`${a.id} ${a.name}`).includes(normalizeSearch(search)),
      ).slice(0, 6)
    : [];
  const overview = useMemo(
    () => previewJourney(nav.fix, targets, end, closed, accessible),
    [nav.fix, targets, end, closed, accessible],
  );
  const TurnIcon =
    nav.instruction?.kind === "left"
      ? CornerUpLeft
      : nav.instruction?.kind === "right"
        ? CornerUpRight
        : nav.instruction?.kind === "uturn"
          ? RotateCcw
          : nav.instruction?.kind === "arrive"
            ? CheckCircle2
            : ArrowUp;
  useEffect(() => {
    const aisle = AISLES.find((a) => a.id === initialAisle);
    if (aisle) {
      setExplore(aisle.node);
      setView("navigation");
    }
  }, [initialAisle]);
  function startShopping() {
    setExplore(null);
    setThreeD(false);
    nav.start();
    setView("navigation");
  }
  function locate(node: string) {
    setLocationNode(node);
    nav.selectLocation(node);
    setLocationOpen(false);
  }
  function itemRow(item: Item) {
    return (
      <div
        className={
          "shop-item " +
          (item.checked ? "is-collected" : "") +
          (!item.active ? " is-archived" : "")
        }
        key={item.id}
      >
        <label className="shop-check">
          <input
            type="checkbox"
            aria-label={`Mark ${item.name} collected`}
            checked={item.checked}
            disabled={busy}
            onChange={(e) =>
              act("list-check", { id: item.id, value: e.target.checked })
            }
          />
          <span>
            <Check size={18} />
          </span>
        </label>
        <div className="shop-item-copy">
          <strong>{item.name}</strong>
          <span>{item.brand}</span>
          <small>
            {item.active
              ? `${item.aisle} · Shelf ${item.shelf}`
              : "Unavailable in catalogue · excluded from route"}
          </small>
        </div>
        <div className="shop-quantity" aria-label={`Quantity of ${item.name}`}>
          <button
            aria-label={`Decrease quantity of ${item.name}`}
            disabled={busy || item.quantity <= 1}
            onClick={() =>
              act("list-quantity", { id: item.id, quantity: item.quantity - 1 })
            }
          >
            <Minus size={16} />
          </button>
          <output>{item.quantity}</output>
          <button
            aria-label={`Increase quantity of ${item.name}`}
            disabled={busy || item.quantity >= 99}
            onClick={() =>
              act("list-quantity", { id: item.id, quantity: item.quantity + 1 })
            }
          >
            <Plus size={16} />
          </button>
        </div>
        <button
          className="shop-remove"
          aria-label={`Remove ${item.name}`}
          disabled={busy}
          onClick={() => act("list-remove", { id: item.id })}
        >
          <X size={18} />
        </button>
      </div>
    );
  }
  const locationControls = (
    <div className="shop-location-bar">
      <div>
        <MapPin size={20} />
        <span>
          {nav.active ? "Position near" : "Starting from"}:{" "}
          <strong>
            {nav.fix.source === "browser" && nav.problem
              ? "Not confirmed"
              : hereLabel}
          </strong>
          <small>{sourceLabel}</small>
        </span>
      </div>
      <button className="shop-secondary" onClick={() => setLocationOpen(true)}>
        <LocateFixed size={17} />
        Update my location
      </button>
    </div>
  );
  const nextCard = (
    <div
      className={
        "shop-next " +
        (nav.active && !nav.problem && nav.instruction?.kind === "arrive"
          ? "at-stop"
          : "")
      }
    >
      <span className="shop-next-icon">
        <ShoppingBasket size={24} />
      </span>
      <div>
        <small>
          {nav.active && nav.instruction?.kind === "arrive" && !nav.problem
            ? "AT YOUR NEXT STOP"
            : "NEXT ON YOUR ROUTE"}
        </small>
        <strong>
          {pending.length || explore
            ? nextName
            : list.length
              ? "Ready for checkout"
              : "Add your first product"}
        </strong>
        <p>
          {pending.length || explore || list.length
            ? nextDetail
            : "Build a list and we’ll guide you aisle by aisle."}
        </p>
        {nextItems.length > 1 && (
          <p>
            + {nextItems.length - 1} more item{nextItems.length > 2 ? "s" : ""}{" "}
            in this aisle
          </p>
        )}
      </div>
      {nav.journey && (pending.length > 0 || explore || nav.active) && (
        <span className="shop-next-distance">
          {metres(nav.journey.distance)}
          <small>to this stop</small>
        </span>
      )}
    </div>
  );
  return (
    <section className="shopper-experience" aria-label="Shopping companion">
      <div className="shop-hero">
        <div>
          <span className="shop-eyebrow">YOUR SHOPPING COMPANION</span>
          <h1>What do you need today?</h1>
          <p>Build your list. Find your aisle. Take the next turn.</p>
        </div>
        <button className="shop-secondary" onClick={onHelp}>
          <Headphones size={18} />
          Help
        </button>
      </div>
      <div className="shop-search-area">
        <label className="shop-search">
          <Search size={24} />
          <input
            aria-label="Find a product or aisle"
            placeholder="Find a product or aisle"
            maxLength={120}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
          />
          {search && (
            <button
              aria-label="Clear product search"
              onClick={() => setSearch("")}
            >
              <X size={20} />
            </button>
          )}
        </label>
        {search.trim() && (
          <section className="shop-search-results" aria-label="Search results">
            <div className="shop-results-heading">
              <strong>
                {matches.length} products · {aisleResults.length} aisles
              </strong>
              <small>Stock quantities are not connected</small>
            </div>
            {results.map((p) => (
              <div className="shop-search-result" key={p.id}>
                <span className="shop-product-icon">
                  <ShoppingBasket size={22} />
                </span>
                <div>
                  <strong>{p.name}</strong>
                  <p>
                    {p.brand} · {p.aisle} · Shelf {p.shelf}
                  </p>
                  <small>Listed · stock not connected</small>
                </div>
                <button
                  className="shop-add"
                  disabled={busy || list.some((i) => i.id === p.id)}
                  onClick={() => act("list-add", { id: p.id })}
                >
                  {list.some((i) => i.id === p.id) ? (
                    <>
                      <Check size={17} />
                      Added
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Add
                    </>
                  )}
                </button>
              </div>
            ))}
            {matches.length > searchLimit && (
              <button
                className="shop-secondary"
                onClick={() => setSearchLimit((n) => n + 8)}
              >
                Show more products ({matches.length - searchLimit} remaining)
              </button>
            )}
            {aisleResults.map((a) => (
              <button
                key={a.id}
                className="shop-aisle-result"
                onClick={() => {
                  setExplore(a.node);
                  setSearch("");
                  setView("navigation");
                  setThreeD(false);
                }}
              >
                <MapPin size={18} />
                <span>
                  {a.id} · {a.name}
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))}
            {!results.length && !aisleResults.length && (
              <p className="shop-empty-search">
                No matches. Try “milk”, a brand, or “A03”.
              </p>
            )}
          </section>
        )}
      </div>
      <div className="shop-view-bar">
        <div className="shop-view-tabs" role="group" aria-label="Shopping view">
          <button
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            <List size={19} />
            List view
          </button>
          <button
            aria-pressed={view === "navigation"}
            onClick={() => setView("navigation")}
          >
            <Navigation size={19} />
            Navigation view
          </button>
        </div>
        <span>
          {collected} of {list.length} collected
        </span>
      </div>
      {nextCard}
      {nav.problem && (
        <div className="shop-location-warning" role="status">
          <AlertTriangle size={21} />
          <p>{nav.problem}</p>
          <button onClick={() => setLocationOpen(true)}>Choose location</button>
        </div>
      )}
      {view === "list" ? (
        <div className="shop-list-layout">
          <section className="shop-list-card">
            <div className="shop-section-title">
              <div>
                <h2>{viewer.listName ?? "My shopping list"}</h2>
                <p>
                  {viewer.shopperMode === "member"
                    ? "Saved to your account"
                    : "Private to this guest session"}
                </p>
              </div>
              <a href="/lists">
                My lists <ArrowRight size={17} />
              </a>
            </div>
            {list.length ? (
              <>
                <div className="shop-items">
                  {list.filter((i) => !i.checked).map(itemRow)}
                </div>
                {collected > 0 && (
                  <details className="shop-collected">
                    <summary>
                      <CheckCircle2 size={18} />
                      Collected ({collected})
                    </summary>
                    {list.filter((i) => i.checked).map(itemRow)}
                  </details>
                )}
              </>
            ) : (
              <div className="shop-empty">
                <ShoppingBasket size={44} />
                <h3>Your next shop starts here</h3>
                <p>Search above to add products to your list.</p>
                <button
                  className="shop-secondary"
                  disabled={busy}
                  onClick={() => act("list-demo")}
                >
                  Try a sample list <Plus size={17} />
                </button>
              </div>
            )}
            <div className="shop-list-footer">
              <span>
                {pending.length} item{pending.length === 1 ? "" : "s"} left to
                collect
              </span>
              <small>
                Products marked unavailable are left out of your route.
              </small>
            </div>
          </section>
          <aside className="shop-trip-card">
            <span className="shop-eyebrow">YOUR TRIP</span>
            <h2>Ready when you are.</h2>
            {locationControls}
            <div className="shop-trip-stat">
              <span>
                {Number.isFinite(overview.distance)
                  ? metres(overview.distance)
                  : "No route"}
                <small>estimated full walk</small>
              </span>
              <span>
                {overview.stops.length}
                <small>aisle stops</small>
              </span>
            </div>
            <button
              className="shop-primary"
              disabled={!list.length || busy || !!nav.problem}
              onClick={startShopping}
            >
              {nav.active
                ? "Continue shopping"
                : pending.length
                  ? "Start shopping"
                  : "Go to checkout"}
              <ArrowRight size={20} />
            </button>
            <p className="shop-honesty">
              This concept map uses a selected position. Choose “Demo walk” to
              see moving guidance. Phone tracking needs a calibrated store map.
            </p>
            <button className="shop-link" onClick={() => setLocationOpen(true)}>
              <Radio size={17} />
              Location options
            </button>
          </aside>
        </div>
      ) : (
        <div className="shop-navigation-layout">
          <section className="shop-nav-card">
            {locationControls}
            {explore && (
              <div className="shop-exploring">
                <span>Exploring {nextAisle?.name}</span>
                <button onClick={() => setExplore(null)}>
                  Back to my list route <X size={16} />
                </button>
              </div>
            )}
            {nav.active && (
              <div
                className={"shop-turn " + (nav.problem ? "paused" : "")}
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                <span>
                  <TurnIcon size={38} />
                </span>
                <div>
                  <small>
                    {nav.problem
                      ? "GUIDANCE PAUSED"
                      : nav.rerouted
                        ? "ROUTE UPDATED"
                        : nav.fix.source === "browser"
                          ? "PHONE LOCATION GUIDANCE"
                          : nav.fix.source === "simulation"
                            ? "DEMO GUIDANCE"
                            : "FROM YOUR SELECTED POSITION"}
                  </small>
                  <strong>
                    {nav.problem
                      ? "Update your location to continue"
                      : (nav.instruction?.text ?? "No route available")}
                  </strong>
                  <p>
                    {!nav.problem && nav.journey
                      ? `${metres(nav.journey.distance)} to ${nextName}`
                      : "Your saved list is unchanged."}
                  </p>
                </div>
                <button aria-label="Stop navigation" onClick={nav.stop}>
                  <X size={22} />
                </button>
              </div>
            )}
            {!nav.active && (
              <div className="shop-route-preview">
                <div>
                  <strong>Your route preview</strong>
                  <p>Start shopping for step-by-step directions.</p>
                </div>
                <button
                  className="shop-primary"
                  disabled={!!nav.problem || (!list.length && !explore)}
                  onClick={() => {
                    nav.start();
                    setThreeD(false);
                  }}
                >
                  Start shopping <ArrowRight size={18} />
                </button>
              </div>
            )}
            <div className="shop-map-toolbar">
              <span>
                <MapPin size={16} />
                Ground floor · concept store
              </span>
              <div>
                <button aria-pressed={!threeD} onClick={() => setThreeD(false)}>
                  2D
                </button>
                <button aria-pressed={threeD} onClick={() => setThreeD(true)}>
                  <Box size={16} />
                  3D
                </button>
                {!threeD && (
                  <button
                    aria-pressed={follow}
                    onClick={() => setFollow(!follow)}
                  >
                    <LocateFixed size={16} />
                    {follow ? "Following" : "Overview"}
                  </button>
                )}
              </div>
            </div>
            <div className="shop-map-surface">
              {threeD ? (
                <InteractiveStore
                  route={overview}
                  start={currentNode}
                  selected={nextAisle?.id}
                  onSelect={(id) =>
                    setExplore(AISLES.find((a) => a.id === id)!.node)
                  }
                  closed={closed}
                />
              ) : (
                <StoreMap
                  route={nav.active ? undefined : overview}
                  routePoints={
                    nav.active && !nav.problem ? nav.journey?.points : undefined
                  }
                  position={nav.fix}
                  showPosition={
                    !(nav.fix.source === "browser" && !!nav.problem)
                  }
                  positionLabel={sourceLabel}
                  positionHeading={
                    nav.fix.source === "browser" ? nav.fix.heading : undefined
                  }
                  follow={follow && nav.active && !nav.problem}
                  selected={nextAisle?.id}
                  onSelect={(id) =>
                    setExplore(AISLES.find((a) => a.id === id)!.node)
                  }
                  closed={closed}
                  start={currentNode}
                />
              )}
            </div>
            <p className="shop-map-caption">
              {threeD
                ? "3D overview · use 2D for moving guidance."
                : nav.fix.source === "browser" && nav.problem
                  ? "Position dot hidden until an accurate signal returns."
                  : "Blue dot: " +
                    sourceLabel.toLowerCase() +
                    ". Route follows mapped walkways."}
            </p>
            {!!closed.length && (
              <p className="shop-closure">
                <AlertTriangle size={17} />A walkway is closed. Routes use
                available paths.
              </p>
            )}
            {nav.active &&
              nav.instruction?.kind === "arrive" &&
              !nav.problem && (
                <div className="shop-arrival">
                  <CheckCircle2 size={23} />
                  <div>
                    <strong>
                      {nextItems.length
                        ? "Collect your items here"
                        : explore
                          ? "You’ve reached this aisle"
                          : "You’ve reached the end of your route"}
                    </strong>
                    <p>
                      {nextItems.length
                        ? "Tick each item below after picking it up. Your next stop updates automatically."
                        : "Follow the store signs and ask staff if you need help."}
                    </p>
                  </div>
                  {!targets.length && (
                    <button className="shop-secondary" onClick={nav.stop}>
                      Finish navigation
                    </button>
                  )}
                </div>
              )}
            <details className="shop-demo-controls">
              <summary>
                <Footprints size={18} />
                Demo walk & route options
              </summary>
              <p>
                Demo walk moves a simulated dot. It does not track your phone or
                trolley.
              </p>
              <div className="shop-demo-buttons">
                <button
                  className="shop-secondary"
                  disabled={
                    !!nav.problem || !nav.journey || nav.journey.distance <= 1.2
                  }
                  onClick={() => (nav.running ? nav.pause() : nav.simulate())}
                >
                  {nav.running ? <Pause size={17} /> : <Play size={17} />}{" "}
                  {nav.running ? "Pause demo" : "Play demo walk"}
                </button>
                <button
                  className="shop-secondary"
                  disabled={
                    !!nav.problem || !nav.journey || nav.journey.distance <= 1.2
                  }
                  onClick={nav.step}
                >
                  Move 2 m in demo
                </button>
              </div>
              <div className="shop-route-options">
                <label>
                  Finish at
                  <select value={end} onChange={(e) => setEnd(e.target.value)}>
                    <option value="checkout">Checkout</option>
                    <option value="exit">SmartKart exit</option>
                  </select>
                </label>
                <label className="shop-accessible">
                  <input
                    type="checkbox"
                    checked={accessible}
                    onChange={(e) => setAccessible(e.target.checked)}
                  />
                  Use accessible paths
                </label>
              </div>
            </details>
          </section>
          <aside className="shop-nav-list">
            <div className="shop-section-title">
              <h2>Pick up next</h2>
              <span>{pending.length} left</span>
            </div>
            {nextItems.length ? (
              nextItems.map(itemRow)
            ) : (
              <p className="shop-aside-note">
                {explore
                  ? "You’re exploring an aisle. Return to your list route to collect products."
                  : pending.length
                    ? "This stop has no pending items."
                    : "All available items are collected. Follow the route to checkout."}
              </p>
            )}
            <details className="shop-remaining">
              <summary>All items ({list.length})</summary>
              {list
                .filter((p) => !nextItems.some((i) => i.id === p.id))
                .map(itemRow)}
            </details>
            <button className="shop-secondary" onClick={() => setView("list")}>
              <List size={17} />
              Edit shopping list
            </button>
            <button className="shop-link" onClick={onHelp}>
              <Headphones size={17} />
              Ask for help
            </button>
          </aside>
        </div>
      )}
      <Dialog open={locationOpen} onOpenChange={setLocationOpen}>
        <DialogContent className="shop-location-dialog">
          <DialogHeader>
            <DialogTitle>Update my location</DialogTitle>
            <DialogDescription>
              Choose how SmartKart gets your position. A selected location and a
              demo walk are not live tracking.
            </DialogDescription>
          </DialogHeader>
          <label className="shop-location-select">
            I’m standing at
            <select
              value={locationNode}
              onChange={(e) => setLocationNode(e.target.value)}
            >
              <option value="entrance">Entrance</option>
              {AISLES.map((a) => (
                <option key={a.id} value={a.node}>
                  {a.id} · {a.name}
                </option>
              ))}
              <option value="checkout">Checkout</option>
              <option value="exit">Exit</option>
            </select>
          </label>
          <button className="shop-primary" onClick={() => locate(locationNode)}>
            <MapPin size={18} />
            Use selected location
          </button>
          <div className="shop-phone-option">
            <strong>Automatic phone location</strong>
            <p>
              Requires a surveyed, calibrated store map and a sufficiently
              accurate location signal. Phone GPS alone may not distinguish
              indoor aisles.
            </p>
            <button
              className="shop-secondary"
              onClick={() => {
                nav.usePhone();
                setLocationOpen(false);
              }}
            >
              <LocateFixed size={18} />
              {nav.phone
                ? nav.problem
                  ? "Retry phone location"
                  : "Restart phone location"
                : "Use phone location"}
            </button>
            {nav.phone && (
              <button className="shop-link" onClick={() => locate(currentNode)}>
                Stop phone tracking
              </button>
            )}
          </div>
          <div className="shop-phone-option">
            <strong>Try the navigation demo</strong>
            <p>
              Watch turns and distances update as a simulated shopper moves.
            </p>
            <button
              className="shop-secondary"
              disabled={!list.length && !explore}
              onClick={() => {
                nav.clearMessage();
                nav.simulate();
                setThreeD(false);
                setView("navigation");
                setLocationOpen(false);
              }}
            >
              <Play size={18} />
              Start demo walk
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
