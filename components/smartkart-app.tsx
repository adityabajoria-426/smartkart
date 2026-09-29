"use client";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/hooks/use-workspace";
import { canOperate, type Viewer } from "@/lib/access";
import source from "@/lib/catalogue-source.json";
import { type Session } from "@/lib/demo";
import { AISLES, planRoute } from "@/lib/map";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock3,
  Download,
  Headphones,
  Info,
  LayoutDashboard,
  MapPin,
  Moon,
  Package,
  ParkingCircle,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  Store,
  Sun,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AccountView, TeamView } from "./account-views";
import { CatalogueView } from "./catalogue-view";
import { HelpDialog } from "./help-dialog";
import { ListsView } from "./lists-view";
import { ShopperExperience } from "./shopper-experience";
const StaffWorkspace = lazy(() =>
  import("./staff-workspace").then((m) => ({ default: m.StaffWorkspace })),
);
export type View =
  | "dashboard"
  | "shop"
  | "map"
  | "catalogue"
  | "trolleys"
  | "activity"
  | "bays"
  | "customers"
  | "analytics"
  | "alerts"
  | "maintenance"
  | "account"
  | "team"
  | "lists";
// Use document navigation for cross-page links: the hosted client router can stall
// intercepted clicks. Native anchors also preserve keyboard, history and new-tab behavior.
const NAV = [
  ["dashboard", "Overview", LayoutDashboard, "/"],
  ["map", "Live map", MapPin, "/map"],
  ["trolleys", "Trolleys", ShoppingCart, "/trolleys"],
  ["bays", "Bays & parking", ParkingCircle, "/bays"],
  ["customers", "Customers", Users, "/customers"],
  ["catalogue", "Products", Package, "/catalogue"],
  ["analytics", "Analytics", BarChart3, "/analytics"],
  ["alerts", "Alerts", Bell, "/alerts"],
  ["maintenance", "Maintenance", Wrench, "/maintenance"],
] as const;
const title: Record<View, string> = {
  dashboard: "Smart operations. Smoother journeys.",
  shop: "A smarter way to shop.",
  map: "Your store, in a new dimension.",
  catalogue: "Every product. In its place.",
  trolleys: "Keep every journey moving.",
  activity: "A little help goes a long way.",
  bays: "A place for every trolley.",
  customers: "Every shopper, welcome.",
  analytics: "Understand your operations.",
  alerts: "Your attention, where it matters.",
  maintenance: "Ready for the next journey.",
  account: "Your account. Your shopping.",
  team: "The right access for your team.",
  lists: "Your next shop, already planned.",
};
export default function SmartKartApp({
  view = "dashboard",
  initialViewer,
  signInLink,
  signOutHref,
}: {
  view?: View;
  initialViewer: Viewer;
  signInLink: React.ReactNode;
  signOutHref: string;
}) {
  const operationsScope = ![
      "shop",
      "map",
      "catalogue",
      "account",
      "lists",
    ].includes(view),
    scope = operationsScope ? "operations" : "shop";
  const {
    viewer,
    members,
    state,
    lists,
    catalogueSnapshot,
    setCatalogueSnapshot,
    error,
    busy,
    loadedAt,
    refresh,
    act,
    mutate,
    saveCatalogue,
  } = useWorkspace(scope, initialViewer);
  const operator = canOperate(viewer.role);
  const staffWorkspace = operator && (operationsScope || view === "catalogue");
  const displayName = viewer.account?.name ?? "Guest shopper";
  const initials = viewer.account
    ? displayName
        .split(/[ @._-]+/)
        .slice(0, 2)
        .map((x) => x[0])
        .join("")
        .toUpperCase()
    : "G";
  const [globalSearch, setGlobalSearch] = useState(""),
    [settingsOpen, setSettingsOpen] = useState(false),
    [dark, setDark] = useState(false),
    [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    try {
      setDark(localStorage.getItem("smartkart-theme") === "dark");
      setReduceMotion(localStorage.getItem("smartkart-motion") === "reduce");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("sk-dark", dark);
    try {
      localStorage.setItem("smartkart-theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduceMotion);
    try {
      localStorage.setItem(
        "smartkart-motion",
        reduceMotion ? "reduce" : "auto",
      );
    } catch {}
  }, [reduceMotion]);
  const catalogue = catalogueSnapshot.products;
  const [search, setSearch] = useState(""),
    [department, setDepartment] = useState("all"),
    [selected, setSelected] = useState<string | undefined>(),
    [start, setStart] = useState("entrance"),
    [endpoint, setEndpoint] = useState("checkout"),
    [accessible, setAccessible] = useState(false),
    [showGraph, setShowGraph] = useState(false),
    [showRoute, setShowRoute] = useState(true),
    [page, setPage] = useState(1);
  const [sourcesOpen, setSourcesOpen] = useState(false),
    [helpOpen, setHelpOpen] = useState(false),
    [verify, setVerify] = useState<Session | null>(null),
    [returnBay, setReturnBay] = useState(""),
    [checks, setChecks] = useState({
      identity: true,
      presence: true,
      latch: true,
    }),
    [dwell, setDwell] = useState(false);
  const list = useMemo(
    () =>
      state?.list.flatMap((l) => {
        const p = catalogue.find((p) => p.id === l.id);
        return p
          ? [{ ...p, checked: l.checked, quantity: l.quantity ?? 1 }]
          : [];
      }) ?? [],
    [state?.list, catalogue],
  );
  const plan = useMemo(
    () =>
      planRoute(
        start,
        list
          .filter((p) => !p.checked && p.active)
          .map((p) => AISLES.find((a) => a.id === p.aisle)!.node),
        endpoint,
        state?.closed,
        accessible,
      ),
    [start, list, endpoint, state?.closed, accessible],
  );
  const targetRoute = useMemo(
    () =>
      selected
        ? planRoute(
            start,
            [AISLES.find((a) => a.id === selected)!.node],
            endpoint,
            state?.closed,
            accessible,
          )
        : plan,
    [selected, start, endpoint, state?.closed, accessible, plan],
  );
  const filtered = useMemo(
    () =>
      catalogue.filter(
        (p) =>
          p.active &&
          (department === "all" || p.aisle === department) &&
          `${p.name} ${p.brand} ${p.category} ${p.aisle} ${p.subcategory} ${p.aliases}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [search, department, catalogue],
  );
  const available =
      state?.bays.filter((b) => b.cart && !b.maintenance).length ?? 0,
    active = state?.sessions.filter((s) => !s.returnedAt) ?? [],
    completed = state?.sessions.filter((s) => s.returnedAt) ?? [],
    pendingTasks = state?.tasks.filter((t) => t.status !== "complete") ?? [];
  const shopper = view === "shop",
    isMap = view === "map" || shopper;
  const alertCount = operationsScope
    ? (state?.summary?.openTasks ?? pendingTasks.length) +
      (state?.bays.filter((b) => b.maintenance).length ?? 0) +
      (state?.closed.length ? 1 : 0)
    : 0;
  const matchingAisles = AISLES.filter((a) =>
    `${a.id} ${a.name}`.toLowerCase().includes(globalSearch.toLowerCase()),
  ).slice(0, 3);
  const matchingProducts = catalogue
    .filter(
      (p) =>
        p.active &&
        `${p.name} ${p.brand} ${p.aliases}`
          .toLowerCase()
          .includes(globalSearch.toLowerCase()),
    )
    .slice(0, 4);
  const matchingCarts = operator
    ? [
        ...new Set([
          ...(state?.bays.flatMap((b) => (b.cart ? [b.cart] : [])) ?? []),
          ...active.map((s) => s.cart),
        ]),
      ]
        .filter((c) => c.toLowerCase().includes(globalSearch.toLowerCase()))
        .slice(0, 3)
    : [];
  useEffect(() => {
    setPage(1);
  }, [search, department]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("aisle");
    if (id && AISLES.some((a) => a.id === id)) setSelected(id);
  }, []);
  useEffect(() => {
    const context = (
      document as unknown as {
        modelContext?: {
          registerTool: (t: unknown, o: unknown) => Promise<void>;
        };
      }
    ).modelContext;
    if (!context?.registerTool) return;
    const life = new AbortController();
    const tools = [
      {
        name: "search_smartkart_products",
        description:
          "Read matching demo products and their synthetic aisle locations.",
        inputSchema: {
          type: "object",
          properties: { query: { type: "string" } },
          required: ["query"],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        execute: ({ query }: { query: string }) => {
          if (typeof query !== "string" || query.length > 120)
            throw new Error("Invalid query");
          setSearch(query);
          return catalogue
            .filter(
              (p) =>
                p.active &&
                `${p.name} ${p.brand} ${p.aliases}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
            )
            .slice(0, 15)
            .map((p) => ({ id: p.id, name: p.name, aisle: p.aisle }));
        },
      },
      {
        name: "add_smartkart_list_item",
        description: "Save a product to the current shopper’s private list.",
        inputSchema: {
          type: "object",
          properties: { productId: { type: "string" } },
          required: ["productId"],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        execute: async ({ productId }: { productId: string }) => {
          if (!catalogue.some((p) => p.id === productId))
            throw new Error("Unknown product");
          const ok = await act("list-add", { id: productId });
          if (!ok) throw new Error("Save failed");
          return { added: productId };
        },
      },
    ];
    for (const tool of tools)
      Promise.resolve(
        context.registerTool(tool, { signal: life.signal }),
      ).catch(() => {});
    return () => life.abort();
  }, [act, catalogue]);
  async function changeShopperMode(mode: "guest" | "member") {
    try {
      await mutate("/api/session", { mode });
      window.location.assign("/shop");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change list.");
    }
  }
  async function verifyReturn() {
    if (!verify) return;
    const ok = await act("return-start", {
      id: verify.id,
      bay: returnBay,
      checks,
    });
    if (!ok) return;
    setDwell(true);
    await new Promise((r) => setTimeout(r, 3150));
    const done = await act("return-complete", { id: verify.id });
    setDwell(false);
    if (done) {
      toast.success("Five checks passed. Return recorded once.");
      setVerify(null);
    }
  }
  function beginReturn(s: Session) {
    setVerify(s);
    setReturnBay(
      state?.bays.find((b) => b.station === "Exit" && !b.cart && !b.maintenance)
        ?.id ??
        state?.bays.find((b) => !b.cart && !b.maintenance)?.id ??
        "",
    );
    setChecks({ identity: true, presence: true, latch: true });
  }
  function csvReport() {
    if (!state) return;
    const rows = [
      ["session", "trolley", "mode", "issued_at", "returned_at", "bay"],
      ...state.sessions.map((s) => [
        s.id,
        s.cart,
        s.mode,
        s.issuedAt,
        s.returnedAt ?? "",
        s.returnBay ?? "",
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "smartkart-demo-sessions.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <SidebarProvider
      style={{ "--sidebar-width": "208px" } as React.CSSProperties}
    >
      <div className={"app-wrap " + (!staffWorkspace ? "shopper-shell" : "")}>
        <Sidebar className="sk-sidebar">
          <SidebarHeader>
            <a href={staffWorkspace ? "/" : "/shop"} className="brand">
              <BrandMark />
              <span>
                SMARTKART<small>SHOP SMARTER</small>
              </span>
            </a>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>
                {staffWorkspace ? "STORE WORKSPACE" : "YOUR SHOPPING"}
              </SidebarGroupLabel>
              <SidebarMenu>
                {staffWorkspace ? (
                  NAV.map(([id, label, Icon, href]) => (
                    <SidebarMenuItem key={id}>
                      <SidebarMenuButton asChild isActive={view === id}>
                        <a href={href}>
                          <Icon size={18} />
                          <span>{label}</span>
                          {id === "alerts" && alertCount > 0 && (
                            <b className="nav-count">{alertCount}</b>
                          )}
                        </a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))
                ) : (
                  <>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        asChild
                        isActive={view === "shop" || view === "map"}
                      >
                        <a href="/shop">
                          <ShoppingBasket size={18} />
                          <span>Shop</span>
                        </a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={view === "lists"}>
                        <a href="/lists">
                          <ListIcon />
                          <span>My lists</span>
                        </a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton onClick={() => setHelpOpen(true)}>
                        <Headphones size={18} />
                        <span>Help</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={view === "account"}>
                        <a href="/account">
                          <ShieldCheck size={18} />
                          <span>Account</span>
                        </a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </>
                )}
              </SidebarMenu>
              {staffWorkspace && (
                <SidebarMenu className="secondary-nav">
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={view === "activity"}>
                      <a href="/activity">
                        <Activity size={18} />
                        <span>Activity & tasks</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  {viewer.role === "admin" && (
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={view === "team"}>
                        <a href="/team">
                          <Users size={18} />
                          <span>Team access</span>
                        </a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild>
                      <a href="/account">
                        <ShieldCheck size={18} />
                        <span>My account</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton onClick={() => setSettingsOpen(true)}>
                      <Settings2 size={18} />
                      <span>Settings</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              )}
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            {operator && (
              <a
                href={staffWorkspace ? "/shop" : "/"}
                className="sidebar-promo"
              >
                <span className="promo-orbit" />
                {staffWorkspace ? (
                  <ShoppingBasket size={21} />
                ) : (
                  <Store size={21} />
                )}
                <strong>
                  {staffWorkspace
                    ? "Your shopping companion"
                    : "Store workspace"}
                </strong>
                <span>
                  {staffWorkspace
                    ? "Open shopper view"
                    : "Staff tools & operations"}{" "}
                  <ArrowUpRight size={15} />
                </span>
              </a>
            )}
            <div className="connection-card">
              <span className={"connection-dot " + (error ? "offline" : "")} />
              <div>
                <strong>
                  {error
                    ? "Connection interrupted"
                    : state
                      ? "List connected"
                      : "Connecting…"}
                </strong>
                <small>
                  {staffWorkspace
                    ? "Hardware simulation"
                    : "Concept store demo"}
                </small>
              </div>
              <button
                aria-label="About the demo"
                onClick={() => setSourcesOpen(true)}
              >
                <Info size={15} />
              </button>
            </div>
          </SidebarFooter>
        </Sidebar>
        <main className="workspace">
          <header className="topbar">
            <SidebarTrigger />
            {staffWorkspace ? (
              <div className="global-search-wrap">
                <label className="global-search">
                  <Search size={18} />
                  <input
                    aria-label="Search the workspace"
                    placeholder="Search trolleys, products, or locations…"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setGlobalSearch("");
                    }}
                  />
                  {globalSearch ? (
                    <button
                      aria-label="Close search"
                      onClick={() => setGlobalSearch("")}
                    >
                      <X size={15} />
                    </button>
                  ) : (
                    <kbd>
                      <Search size={12} />
                    </kbd>
                  )}
                </label>
                {globalSearch.trim() && (
                  <div className="global-results">
                    <p>SEARCH THE WORKSPACE</p>
                    {matchingAisles.map((a) => (
                      <button
                        key={a.id}
                        onClick={() => {
                          setSelected(a.id);
                          setShowRoute(true);
                          setGlobalSearch("");
                          if (!isMap && view !== "dashboard")
                            window.location.assign("/map?aisle=" + a.id);
                        }}
                      >
                        <span>
                          <MapPin size={17} />
                        </span>
                        <div>
                          <strong>{a.name}</strong>
                          <small>{a.id} · department</small>
                        </div>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                    {matchingCarts.map((c) => (
                      <a
                        key={c}
                        href="/trolleys"
                        onClick={() => setGlobalSearch("")}
                      >
                        <span>
                          <ShoppingCart size={17} />
                        </span>
                        <div>
                          <strong>{c}</strong>
                          <small>Trolley · open fleet</small>
                        </div>
                        <ChevronRight size={15} />
                      </a>
                    ))}
                    {matchingProducts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelected(p.aisle);
                          setGlobalSearch("");
                          if (!isMap && view !== "dashboard")
                            window.location.assign("/map?aisle=" + p.aisle);
                        }}
                      >
                        <span>
                          <Package size={17} />
                        </span>
                        <div>
                          <strong>{p.name}</strong>
                          <small>
                            {p.brand} · {p.aisle}
                          </small>
                        </div>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                    {!matchingAisles.length &&
                      !matchingCarts.length &&
                      !matchingProducts.length && (
                        <div className="search-empty">
                          No matches. Try “rice”, “A03”, or “SK-001”.
                        </div>
                      )}
                  </div>
                )}
              </div>
            ) : (
              <div className="shop-topbar-title">
                <ShoppingBasket size={19} />
                SmartKart shopping
              </div>
            )}
            <div className="topbar-right">
              <span className="demo-chip">
                <span />
                Pilot demo
              </span>
              <button
                className="top-icon"
                aria-label={
                  dark ? "Switch to light theme" : "Switch to dark theme"
                }
                onClick={() => setDark(!dark)}
              >
                {dark ? <Moon size={21} /> : <Sun size={21} />}
              </button>
              {staffWorkspace && (
                <a
                  href="/alerts"
                  className="top-icon notification-button"
                  aria-label={`${alertCount} alerts`}
                >
                  <Bell size={20} />
                  {alertCount > 0 && <i />}
                </a>
              )}
              <a href="/account" className="profile-button">
                <span className="avatar">{initials}</span>
                <span>
                  <strong>{displayName}</strong>
                  <small>
                    {viewer.shopperMode === "member"
                      ? "Saved member list"
                      : "Private guest list"}
                  </small>
                </span>
                <ChevronDown size={14} />
              </a>
            </div>
          </header>
          <div
            className={
              "page-content " +
              (view === "dashboard" ? "dashboard-content" : "")
            }
          >
            {!isMap && (
              <div
                className={
                  "page-heading " +
                  (view === "dashboard" ? "overview-heading" : "")
                }
              >
                <div className="heading-copy">
                  <p className="greeting">
                    {view === "dashboard"
                      ? `Welcome back, ${displayName.split(" ")[0]}.`
                      : shopper
                        ? "YOUR SHOPPING COMPANION"
                        : (NAV.find((n) => n[0] === view)?.[1] ??
                          (view === "account"
                            ? "MY ACCOUNT"
                            : view === "team"
                              ? "TEAM ACCESS"
                              : view === "lists"
                                ? "MY SHOPPING LISTS"
                                : "ACTIVITY & TASKS"))}
                  </p>
                  <h1>{title[view]}</h1>
                  <p>
                    {view === "dashboard"
                      ? "Your store, trolleys, and shopper journeys. All in view."
                      : isMap
                        ? "Explore the store. Find your essentials. Follow a practical route."
                        : view === "catalogue"
                          ? `${catalogue.filter((p) => p.active).length} products with editable demo prices and aisle locations.`
                          : view === "lists"
                            ? "Save your essentials, adjust quantities and plan your next trip."
                            : view === "customers"
                              ? "Guest and member-linked sessions, available to store staff."
                              : view === "account"
                                ? "Keep your shopping list separate and return to it when you need it."
                                : view === "team"
                                  ? "Manage SmartKart roles for accounts that have joined the store."
                                  : "Connected demo records for the five-trolley SmartKart pilot."}
                  </p>
                </div>
                {view === "dashboard" ? (
                  <div className="metrics-grid compact-metrics">
                    <Metric
                      label="Total trolleys"
                      value="5"
                      icon={ShoppingCart}
                      note="Pilot fleet"
                    />
                    <Metric
                      label="In use"
                      value={state ? `${active.length}` : "—"}
                      icon={ShoppingBasket}
                      note="Open sessions"
                    />
                    <Metric
                      label="Available"
                      value={state ? `${available}` : "—"}
                      icon={Circle}
                      note="Ready to go"
                      tone="green"
                    />
                    <Metric
                      label="Alerts"
                      value={state ? `${alertCount}` : "—"}
                      icon={AlertTriangle}
                      note="Needs attention"
                      tone="orange"
                    />
                  </div>
                ) : (
                  <div className="heading-actions">
                    {isMap ? (
                      <button
                        className="button secondary"
                        onClick={() => setHelpOpen(true)}
                      >
                        <Headphones size={17} />
                        Need assistance?
                      </button>
                    ) : !operationsScope ? (
                      <a href="/shop" className="button secondary">
                        <ShoppingBasket size={17} />
                        My shopping list
                      </a>
                    ) : (
                      <>
                        <button
                          className="button secondary"
                          onClick={refresh}
                          disabled={busy}
                        >
                          <RefreshCw size={16} />
                          Refresh
                        </button>
                        <button
                          className="button primary"
                          onClick={csvReport}
                          disabled={!state}
                        >
                          <Download size={16} />
                          Export loaded sessions
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
            {error && (
              <div className="error-banner" role="alert">
                <AlertTriangle size={19} />
                {error}
                <button onClick={refresh}>Retry</button>
              </div>
            )}
            {!state && !error ? (
              <div className="loading-state">
                <RefreshCw className="spin" />
                Loading your demo workspace…
              </div>
            ) : (
              <>
                {view === "account" && state && (
                  <AccountView
                    viewer={viewer}
                    state={state}
                    signInLink={signInLink}
                    signOutHref={signOutHref}
                    onMode={changeShopperMode}
                    busy={busy}
                  />
                )}
                {view === "team" && <TeamView viewer={viewer} />}
                {view === "lists" && state && (
                  <ListsView
                    viewer={viewer}
                    state={state}
                    lists={lists}
                    products={catalogue}
                    busy={busy}
                    act={act}
                    mutate={(body) => mutate("/api/lists", body)}
                  />
                )}
                {isMap && state && (
                  <ShopperExperience
                    products={catalogue}
                    list={list}
                    viewer={viewer}
                    closed={state.closed}
                    busy={busy}
                    act={act}
                    onHelp={() => setHelpOpen(true)}
                    initialNavigation={view === "map"}
                    initialAisle={selected}
                  />
                )}
                {view === "catalogue" && (
                  <CatalogueView
                    snapshot={catalogueSnapshot}
                    operator={operator}
                    listIds={list.map((p) => p.id)}
                    busy={busy}
                    onAdd={(id) => act("list-add", { id })}
                    onChange={setCatalogueSnapshot}
                    post={saveCatalogue}
                  />
                )}
                {operationsScope && state && (
                  <Suspense fallback={<p>Loading staff workspace…</p>}>
                    <StaffWorkspace
                      view={view}
                      state={state}
                      viewer={viewer}
                      members={members}
                      busy={busy}
                      act={act}
                      targetRoute={targetRoute}
                      selected={selected}
                      setSelected={setSelected}
                      setSourcesOpen={setSourcesOpen}
                      setHelpOpen={setHelpOpen}
                      list={list}
                      beginReturn={beginReturn}
                    />
                  </Suspense>
                )}
              </>
            )}
            <footer className="page-footer">
              <span>TECHNOLOGY THAT KEEPS YOU ON TRACK</span>
              <div>
                <button onClick={() => setSourcesOpen(true)}>
                  Demo data & assumptions <ArrowUpRight size={12} />
                </button>
                <span>
                  SMARTKART <b>v2.4</b>
                </span>
              </div>
            </footer>
          </div>
        </main>
      </div>
      <Toaster position="bottom-right" theme={dark ? "dark" : "light"} />
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your workspace, your way.</DialogTitle>
            <DialogDescription>
              Display preferences are saved on this device.
            </DialogDescription>
          </DialogHeader>
          <div className="settings-option">
            <div>
              <strong>Dark appearance</strong>
              <p>A darker interface for evening operations.</p>
            </div>
            <Switch
              checked={dark}
              onCheckedChange={setDark}
              aria-label="Dark appearance"
            />
          </div>
          <div className="settings-option">
            <div>
              <strong>Reduce animation</strong>
              <p>Keep transitions and route previews still.</p>
            </div>
            <Switch
              checked={reduceMotion}
              onCheckedChange={setReduceMotion}
              aria-label="Reduce animation"
            />
          </div>
          <div className="settings-summary">
            <Store size={22} />
            <div>
              <strong>Ahmedabad Hypermart · concept</strong>
              <p>Ground floor · 24 departments · 5 bays</p>
              <small>
                Store records and your private list refresh every 20 seconds.
              </small>
            </div>
          </div>
          <button
            className="button secondary"
            onClick={() => {
              setSettingsOpen(false);
              setSourcesOpen(true);
            }}
          >
            <Info size={16} />
            Data & project notes
          </button>
        </DialogContent>
      </Dialog>

      <Dialog open={sourcesOpen} onOpenChange={setSourcesOpen}>
        <DialogContent className="notes-dialog">
          <DialogHeader>
            <DialogTitle>Built on clear assumptions.</DialogTitle>
            <DialogDescription>
              SmartKart pilot demo · data, map and engineering boundaries
            </DialogDescription>
          </DialogHeader>
          <div className="notes-content">
            <h3>Product data</h3>
            <p>
              The original seed contains 480 sampled rows from Suraj Jha’s
              BigBasket dataset ({source.sourceRows.toLocaleString()} rows).
              Product names, brands and historical prices come from the dataset.
              Aisles and shelf labels are added by SmartKart. Staff can edit or
              archive products and import CSV rows. Demo prices are not current
              store offers.
            </p>
            <a href={source.source} target="_blank" rel="noreferrer">
              View Kaggle dataset <ArrowUpRight size={14} />
            </a>
            <p>
              CC BY-NC-SA 4.0. This is a non-commercial demonstration. Replace
              the catalogue with retailer-authorised data before commercial use.{" "}
              <a
                href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                License
              </a>
            </p>
            <h3>A large-format Indian hypermarket concept</h3>
            <p>
              100 × 78 metres, 24 departments, 2.4–4 metre modelled corridors
              and five docking bays. It is not the surveyed map of India’s
              largest supermarket or any real retail branch. Aisle positions,
              stock and operational events are synthetic.
            </p>
            <h3>Routing that follows the floor</h3>
            <p>
              Dijkstra shortest paths run on a walkway graph. Nearest-neighbour
              ordering and up to five 2-opt passes improve multi-stop routes.
              Shelf rectangles are non-walkable. Closures remove edges. This
              heuristic does not guarantee a globally optimal list order.
            </p>
            <h3>Hardware & deployment boundary</h3>
            <p>
              Issue, return, maintenance and staff arrival are simulations.
              Server-side session checks, a timed dwell and deduplication
              demonstrate the workflow; this is not hardware safety validation.
              Guest lists are isolated by a temporary browser session; member
              lists belong to the signed-in account. Staff and administrator
              permissions are enforced by the server. Dock hardware is still
              simulated.
            </p>
            <h3>Next integration inputs</h3>
            <p>
              Measured branch plan, retailer product-location CSV, confirmed
              ESP32 event contract, retailer identity integration and a verified
              host-store operating process.
            </p>
          </div>
        </DialogContent>
      </Dialog>
      <HelpDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        tasks={operationsScope ? [] : (state?.tasks ?? [])}
        busy={busy}
        act={act}
        refresh={refresh}
      />

      <Dialog
        open={!!verify}
        onOpenChange={(v) => {
          if (!dwell && !v) setVerify(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verify {verify?.cart} return</DialogTitle>
            <DialogDescription>
              Five-condition simulation. The sensors below are test inputs, not
              physical readings.
            </DialogDescription>
          </DialogHeader>
          <Select
            value={returnBay}
            onValueChange={setReturnBay}
            disabled={dwell}
          >
            <SelectTrigger aria-label="Return bay">
              <SelectValue placeholder="Choose an empty bay" />
            </SelectTrigger>
            <SelectContent>
              {state?.bays
                .filter((b) => !b.cart && !b.maintenance)
                .map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.id} · {b.station}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <div className="verification-list">
            {(
              [
                [
                  "identity",
                  "Trolley identity matches",
                  "Active issue session located",
                ],
                ["presence", "Fully inserted", "Dock presence sensor asserted"],
                ["latch", "Latch secured", "Closed feedback received"],
              ] as const
            ).map(([key, label, note], i) => (
              <label key={key}>
                <span className="step-number">{i + 1}</span>
                <p>
                  <strong>{label}</strong>
                  <small>{note}</small>
                </p>
                <Checkbox
                  checked={checks[key]}
                  disabled={dwell}
                  aria-label={label}
                  onCheckedChange={(v) =>
                    setChecks((s) => ({ ...s, [key]: v === true }))
                  }
                />
              </label>
            ))}
            <div>
              <span className="step-number">4</span>
              <p>
                <strong>Stable dwell · 3 seconds</strong>
                <small>
                  {dwell
                    ? "Server timer running…"
                    : "Begins after the first three conditions pass"}
                </small>
              </p>
              {dwell ? (
                <RefreshCw size={18} className="spin" />
              ) : (
                <Clock3 size={18} />
              )}
            </div>
            <div>
              <span className="step-number">5</span>
              <p>
                <strong>Close exactly once</strong>
                <small>Active session and duplicate-event check</small>
              </p>
              <ShieldCheck size={18} />
            </div>
          </div>
          <button
            className="button primary full"
            disabled={busy || dwell || !returnBay}
            onClick={verifyReturn}
          >
            {dwell ? "Verifying stable dwell…" : "Run return verification"}{" "}
            <ShieldCheck size={17} />
          </button>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}
function Metric({
  label,
  value,
  suffix,
  icon: Icon,
  note,
  tone = "blue",
}: {
  label: string;
  value: string;
  suffix?: string;
  icon: typeof ShoppingCart;
  note: string;
  tone?: string;
}) {
  return (
    <section className={"metric metric-" + tone}>
      <span className="metric-icon">
        <Icon size={22} />
      </span>
      <div>
        <span>{label}</span>
        <h2>
          {value}
          <small>{suffix}</small>
        </h2>
        <p>{note}</p>
      </div>
    </section>
  );
}
function FlagIcon() {
  return <CheckCircle2 size={18} />;
}
function time(s: string) {
  return new Date(s).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
function createRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function BrandMark() {
  return (
    <svg
      className="brand-logo"
      viewBox="0 0 40 44"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M21 1 37 10 29 15 21 10 11 16 30 27 30 34 19 41 3 32 11 27 19 32 24 29 3 17 3 11Z"
        fill="url(#brand-gradient)"
      />
      <path d="m21 1 16 9-8 5-8-5-10 6-8-5Z" fill="#398cfb" />
      <defs>
        <linearGradient
          id="brand-gradient"
          x1="4"
          y1="0"
          x2="33"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#5497ff" />
          <stop offset="1" stopColor="#3635b2" />
        </linearGradient>
      </defs>
    </svg>
  );
}
function relativeTime(s: string) {
  const n = Math.max(0, Date.now() - new Date(s).getTime());
  return n < 60000
    ? "Just now"
    : n < 3600000
      ? `${Math.floor(n / 60000)} min ago`
      : n < 86400000
        ? `${Math.floor(n / 3600000)} hr ago`
        : new Date(s).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          });
}

function ListIcon() {
  return <ShoppingBasket size={18} />;
}
