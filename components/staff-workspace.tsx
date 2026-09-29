"use client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type Viewer } from "@/lib/access";
import { type DemoState, type Session } from "@/lib/demo";
import { CLOSURE_EDGE, planRoute } from "@/lib/map";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Circle,
  Headphones,
  Info,
  Layers,
  Package,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  Store,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { toast } from "sonner";
import { DeferredStore as InteractiveStore } from "./deferred-store";
import type { View } from "./smartkart-app";
import { StaffTask } from "./staff-task";
const OperationsViews = lazy(() =>
  import("./operations-views").then((m) => ({ default: m.OperationsViews })),
);
const HistoryPanel = lazy(() =>
  import("./history-panel").then((m) => ({ default: m.HistoryPanel })),
);
export function StaffWorkspace({
  view,
  state,
  viewer,
  members,
  busy,
  act,
  targetRoute,
  selected,
  setSelected,
  setSourcesOpen,
  setHelpOpen,
  list,
  beginReturn,
}: {
  view: View;
  state: DemoState;
  viewer: Viewer;
  members: { id: string; name: string }[];
  busy: boolean;
  act: (action: string, values?: Record<string, unknown>) => Promise<boolean>;
  targetRoute: ReturnType<typeof planRoute>;
  selected?: string;
  setSelected: (id: string | undefined) => void;
  setSourcesOpen: (v: boolean) => void;
  setHelpOpen: (v: boolean) => void;
  list: { checked: boolean; active: boolean }[];
  beginReturn: (s: Session) => void;
}) {
  const [mode, setMode] = useState("Guest"),
    [memberId, setMemberId] = useState("");
  const active = state.sessions.filter((s) => !s.returnedAt),
    pendingTasks = state.tasks.filter((t) => t.status !== "complete");
  return (
    <>
      {" "}
      {view === "dashboard" && (
        <div className="overview-grid">
          <div className="overview-map-column">
            <div className="map-section-heading">
              <div>
                <span className="connection-dot" />
                <strong>Store overview</strong>
                <span className="muted">Ahmedabad concept</span>
              </div>
              <a href="/map" className="text-link">
                Explore map <ArrowUpRight size={15} />
              </a>
            </div>
            <InteractiveStore
              route={targetRoute}
              selected={selected}
              onSelect={(id) => setSelected(id)}
              onClear={() => setSelected(undefined)}
              onShop={() => window.location.assign("/shop")}
              closed={state?.closed}
              bays={state?.bays}
            />
            <div className="store-meta-strip">
              <span>
                <Layers size={15} />
                <b>24</b> departments
              </span>
              <span>
                <Store size={15} />
                <b>7,800</b> m² concept
              </span>
              <button onClick={() => setSourcesOpen(true)}>
                <Info size={14} />
                Map & data notes
              </button>
            </div>
          </div>
          <aside className="overview-aside">
            <section className="surface live-activity">
              <div className="section-heading">
                <h2>
                  Live activity <span className="live-dot" />
                </h2>
                <a className="text-link" href="/activity">
                  View all <ArrowRight size={14} />
                </a>
              </div>
              <p className="panel-subtitle">Latest saved demo events</p>
              <div className="activity-list">
                {state?.events.slice(0, 4).map((e, i) => (
                  <div key={e.id}>
                    <span className={"event-icon event-" + i}>
                      {/return/i.test(e.message) ? (
                        <ArrowDownToLine size={19} />
                      ) : /help|assist/i.test(e.message) ? (
                        <Headphones size={19} />
                      ) : /list|product/i.test(e.message) ? (
                        <Package size={19} />
                      ) : (
                        <ShoppingCart size={19} />
                      )}
                    </span>
                    <div>
                      <p>{e.message}</p>
                      <small>{relativeTime(e.at)}</small>
                    </div>
                  </div>
                ))}
              </div>
              {(state?.events.length ?? 0) < 2 && (
                <div className="activity-invitation">
                  <p>Your next journey starts here.</p>
                  <a href="/trolleys">
                    Issue a demo trolley <ArrowRight size={14} />
                  </a>
                </div>
              )}
            </section>
            <section className="surface bay-status-panel">
              <div className="section-heading">
                <h2>Bay status</h2>
                <a className="text-link" href="/bays">
                  View all <ArrowRight size={14} />
                </a>
              </div>
              <div className="bay-mini-grid">
                {state?.bays.map((b) => (
                  <a
                    key={b.id}
                    href="/bays"
                    className={
                      "bay-mini " +
                      (b.maintenance ? "fault" : b.cart ? "occupied" : "empty")
                    }
                  >
                    {b.maintenance ? (
                      <AlertTriangle size={19} />
                    ) : b.cart ? (
                      <ShoppingCart size={19} />
                    ) : (
                      <Circle size={18} />
                    )}
                    <strong>{b.id}</strong>
                    <small>
                      {b.maintenance ? "Isolated" : b.cart ? "Docked" : "Empty"}
                    </small>
                  </a>
                ))}
              </div>
              <div className="station-brackets">
                <span>Entrance · B01–03</span>
                <span>Exit · B04–05</span>
              </div>
            </section>
            <button
              className="assistance-card"
              onClick={() => setHelpOpen(true)}
            >
              <span className="headphone-icon">
                <Headphones size={27} />
              </span>
              <span>
                <strong>Need assistance?</strong>
                <small>
                  Add a shopper request
                  <br />
                  to the staff task queue.
                </small>
              </span>
              <span className="assistance-arrow">
                <ArrowRight size={17} />
              </span>
            </button>
            <a href="/shop" className="journey-card">
              <div>
                <span className="tiny-label">SHOPPING COMPANION</span>
                <ShoppingBasket size={19} />
              </div>
              <strong>
                A little planning.
                <br />A lot less wandering.
              </strong>
              <p>
                {list.filter((p) => !p.checked && p.active).length} essentials
                on your demo list
              </p>
              <span>
                Plan your shop <ArrowRight size={16} />
              </span>
            </a>
          </aside>
        </div>
      )}
      {(view === "trolleys" || view === "bays") && (
        <>
          <div className="data-notice">
            <Info size={17} />
            <span>
              Hardware simulator. Actions persist in the demo database; no
              physical locks or sensors are connected.
            </span>
          </div>
          <div className="bay-mode">
            <span>Issue mode</span>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger aria-label="Issue mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["Guest", "Member", "Assisted"].map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {mode === "Member" && (
              <Select value={memberId} onValueChange={setMemberId}>
                <SelectTrigger aria-label="Member account">
                  <SelectValue placeholder="Choose an enrolled member" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <small>
              {mode === "Guest"
                ? "No phone, deposit or account required."
                : mode === "Member"
                  ? "Select the member account to link this simulated journey."
                  : "Simulated staff-assisted issue."}
            </small>
          </div>
          <div className="bay-grid">
            {state?.bays.map((b) => (
              <section
                className={"bay-card " + (b.maintenance ? "maintenance" : "")}
                key={b.id}
              >
                <div className="bay-top">
                  <span>{b.id}</span>
                  <span
                    className={
                      "status-pill " +
                      (b.maintenance ? "amber" : b.cart ? "green" : "neutral")
                    }
                  >
                    {b.maintenance
                      ? "Maintenance"
                      : b.cart
                        ? "Ready to issue"
                        : "Awaiting return"}
                  </span>
                </div>
                <div className="bay-cart">
                  <ShoppingCart strokeWidth={1.2} size={62} />
                  <span>{b.cart ?? "Empty bay"}</span>
                </div>
                <h3>{b.station} station</h3>
                <p>
                  {b.station === "Entrance"
                    ? "Pick-up before shopping"
                    : "Verified return after checkout"}
                </p>
                <button
                  className="button primary full"
                  disabled={
                    busy ||
                    !b.cart ||
                    b.maintenance ||
                    (mode === "Member" && !memberId)
                  }
                  onClick={async () => {
                    if (
                      await act("issue", {
                        bay: b.id,
                        mode,
                        memberId: mode === "Member" ? memberId : undefined,
                      })
                    )
                      toast.success("Demo trolley issued. Session opened.");
                  }}
                >
                  Simulate issue <ArrowUpRight size={15} />
                </button>
                <label className="bay-maintenance">
                  Isolate bay
                  <Switch
                    checked={b.maintenance}
                    disabled={busy}
                    onCheckedChange={(v) =>
                      act("maintenance", { bay: b.id, value: v })
                    }
                  />
                </label>
              </section>
            ))}
          </div>
          <section className="surface">
            <div className="section-heading">
              <h2>Active shopping sessions</h2>
              <span className="number-badge">{active.length}</span>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Trolley</TableHead>
                  <TableHead>Access mode</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Location confidence</TableHead>
                  <TableHead className="right">Return</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {active.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <strong>{s.cart}</strong>
                    </TableCell>
                    <TableCell>{s.mode}</TableCell>
                    <TableCell>{time(s.issuedAt)}</TableCell>
                    <TableCell>
                      <span className="muted">
                        Issued · location unconfirmed
                      </span>
                    </TableCell>
                    <TableCell className="right">
                      <button
                        className="small-button"
                        onClick={() => beginReturn(s)}
                      >
                        Verify return <ShieldCheck size={15} />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!active.length && (
              <p className="empty-copy">
                All trolleys are docked. Issue one to try a return.
              </p>
            )}
          </section>
        </>
      )}
      {view === "activity" && (
        <div className="activity-grid">
          <section className="surface">
            <div className="section-heading">
              <h2>Staff task queue</h2>
              <small>Up to 50 open + 25 completed; browse all below</small>
              <span className="number-badge">
                {state?.summary?.openTasks ?? pendingTasks.length} open
              </span>
            </div>
            <div className="tasks">
              {state?.tasks.map((t) => (
                <StaffTask
                  key={t.id}
                  task={t}
                  accountId={viewer.account?.id}
                  members={members}
                  busy={busy}
                  act={act}
                />
              ))}
              {!state?.tasks.length && (
                <p className="empty-copy">
                  No tasks yet. Shopper help requests will appear here.
                </p>
              )}
            </div>
          </section>
          <section className="surface">
            <div className="section-heading">
              <h2>Event log</h2>
              <span className="muted">Demo events</span>
            </div>
            <div className="event-timeline">
              {state?.events.map((e) => (
                <div key={e.id}>
                  <span />
                  <p>
                    {e.message}
                    <small>{new Date(e.at).toLocaleString("en-IN")}</small>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {["activity", "customers"].includes(view) && (
        <Suspense fallback={<p>Loading history…</p>}>
          <HistoryPanel
            kind={view === "activity" ? "tasks" : "sessions"}
            accountId={viewer.account?.id}
            members={members}
            busy={busy}
            act={act}
          />
        </Suspense>
      )}
      {view === "maintenance" && state && (
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Walkway access</h2>
              <p className="muted">
                Close the demo cross-aisle to test shopper detours.
              </p>
            </div>
            <label className="bay-maintenance">
              Central cross-aisle closed
              <Switch
                checked={state.closed.includes(CLOSURE_EDGE)}
                disabled={busy}
                onCheckedChange={(value) => act("closure", { value })}
              />
            </label>
          </div>
        </section>
      )}
      {state &&
        ["customers", "analytics", "alerts", "maintenance"].includes(view) && (
          <Suspense fallback={<p>Loading staff tools…</p>}>
            <OperationsViews
              view={view}
              state={state}
              accountId={viewer.account?.id}
              members={members}
              busy={busy}
              act={act}
              onReturn={beginReturn}
            />
          </Suspense>
        )}
    </>
  );
}
function time(s: string) {
  return new Date(s).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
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
