"use client";
import { StaffTask } from "./staff-task";
import { useState } from "react";
import {
  Users,
  ShieldCheck,
  ShoppingCart,
  ArrowRight,
  AlertTriangle,
  Wrench,
  Check,
  Headphones,
  Clock3,
  Route,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Cell } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import type { DemoState, Session } from "@/lib/demo";
import type { View } from "./smartkart-app";

export function OperationsViews({
  view,
  state,
  busy,
  act,
  onReturn,
  accountId,
  members,
}: {
  accountId?: string;
  members: { id: string; name: string }[];
  view: View;
  state: DemoState;
  busy: boolean;
  act: (action: string, values?: Record<string, unknown>) => Promise<boolean>;
  onReturn: (session: Session) => void;
}) {
  const [mode, setMode] = useState("all");
  const open = state.sessions.filter((s) => !s.returnedAt),
    returned = state.sessions.filter((s) => s.returnedAt);
  const tasks = state.tasks.filter((t) => t.status !== "complete");
  const isolated = state.bays.filter((b) => b.maintenance);
  const distribution = ["Guest", "Member", "Assisted"].map((name, i) => ({
    name,
    sessions:
      state.summary?.modes[name] ??
      state.sessions.filter((s) => s.mode === name).length,
    fill: ["#3983ef", "#90b8ff", "#48b7a0"][i],
  }));
  const duration = state.summary
    ? state.summary.averageMinutes === null
      ? null
      : Math.round(state.summary.averageMinutes)
    : returned.length
      ? Math.round(
          returned.reduce(
            (sum, s) =>
              sum +
              (new Date(s.returnedAt!).getTime() -
                new Date(s.issuedAt).getTime()) /
                60000,
            0,
          ) / returned.length,
        )
      : null;
  const stations = ["Entrance", "Exit"].map((name) => ({
    name,
    docked: state.bays.filter(
      (b) => b.station === name && b.cart && !b.maintenance,
    ).length,
    empty: state.bays.filter(
      (b) => b.station === name && !b.cart && !b.maintenance,
    ).length,
    isolated: state.bays.filter((b) => b.station === name && b.maintenance)
      .length,
  }));
  if (view === "customers")
    return (
      <>
        <div className="access-cards">
          {distribution.map((m, i) => (
            <section className="surface access-card" key={m.name}>
              <span className={"access-symbol access-" + i}>
                {i === 0 ? (
                  <Users />
                ) : i === 1 ? (
                  <ShieldCheck />
                ) : (
                  <Headphones />
                )}
              </span>
              <div>
                <h2>{m.name} access</h2>
                <p>
                  {i === 0
                    ? "Free shopping, without an account."
                    : i === 1
                      ? "A reusable demo member credential."
                      : "Guided access with staff support."}
                </p>
                <strong>
                  {m.sessions}{" "}
                  <small>
                    demo {m.sessions === 1 ? "session" : "sessions"}
                  </small>
                </strong>
              </div>
            </section>
          ))}
        </div>
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Shopper journeys</h2>
              <p>
                Active sessions and 50 recent returns · browse full history
                above
              </p>
            </div>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger aria-label="Filter customer access mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All access modes</SelectItem>
                {distribution.map((m) => (
                  <SelectItem key={m.name} value={m.name}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Session</TableHead>
                <TableHead>Trolley</TableHead>
                <TableHead>Access</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.sessions
                .filter((s) => mode === "all" || s.mode === mode)
                .map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <span className="session-code">
                        {s.id.length > 14
                          ? s.id.slice(0, 8).toUpperCase()
                          : s.id}
                      </span>
                    </TableCell>
                    <TableCell>
                      <strong>{s.cart}</strong>
                    </TableCell>
                    <TableCell>{s.mode}</TableCell>
                    <TableCell>
                      {new Date(s.issuedAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </TableCell>
                    <TableCell>
                      <span
                        className={
                          "status-pill " + (s.returnedAt ? "neutral" : "blue")
                        }
                      >
                        {s.returnedAt ? "Returned" : "Shopping"}
                      </span>
                    </TableCell>
                    <TableCell>
                      {s.returnedAt ? (
                        <span className="muted">{s.returnBay}</span>
                      ) : (
                        <button
                          className="small-button"
                          onClick={() => onReturn(s)}
                        >
                          Verify return <ArrowRight size={14} />
                        </button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
          {!state.sessions.some((s) => mode === "all" || s.mode === mode) && (
            <p className="empty-copy">No sessions in this access mode yet.</p>
          )}
        </section>
      </>
    );
  if (view === "analytics")
    return (
      <>
        <div className="analytics-metrics">
          <section className="surface">
            <Users size={22} />
            <span>Total demo sessions</span>
            <strong>
              {state.summary?.totalSessions ?? state.sessions.length}
            </strong>
            <small>{open.length} currently open</small>
          </section>
          <section className="surface">
            <ShieldCheck size={22} />
            <span>Verified returns</span>
            <strong>
              {state.summary?.returnedSessions ?? returned.length}
            </strong>
            <small>Five-condition workflow</small>
          </section>
          <section className="surface">
            <Clock3 size={22} />
            <span>Average completed journey</span>
            <strong>
              {duration === null ? "—" : duration === 0 ? "<1" : duration}
              <small>{duration !== null ? " min" : ""}</small>
            </strong>
            <small>
              {returned.length
                ? `Based on ${state.summary?.returnedSessions ?? returned.length} returned sessions`
                : "Available after the first return"}
            </small>
          </section>
        </div>
        <div className="analytics-grid">
          <section className="surface chart-panel">
            <div className="section-heading">
              <div>
                <h2>How shoppers get started</h2>
                <p>Session count by access mode</p>
              </div>
              <span className="demo-chip">Demo records</span>
            </div>
            <ChartContainer
              config={{ sessions: { label: "Sessions", color: "#3983ef" } }}
              className="operations-chart"
            >
              <BarChart
                data={distribution}
                margin={{ left: -20, right: 25, top: 15, bottom: 5 }}
                accessibilityLayer
              >
                <CartesianGrid vertical={false} strokeDasharray="4 4" />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={12}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip content={<ChartTooltipContent hideIndicator />} />
                <Bar dataKey="sessions" radius={[7, 7, 0, 0]} maxBarSize={64}>
                  {distribution.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </section>
          <section className="surface chart-panel">
            <div className="section-heading">
              <div>
                <h2>Docking capacity</h2>
                <p>Current bays by station and state</p>
              </div>
            </div>
            <ChartContainer
              config={{
                docked: { label: "Docked", color: "#3983ef" },
                empty: { label: "Empty", color: "#b9d1f7" },
                isolated: { label: "Isolated", color: "#e7ac59" },
              }}
              className="operations-chart"
            >
              <BarChart
                data={stations}
                margin={{ left: -20, right: 25, top: 15, bottom: 5 }}
                accessibilityLayer
              >
                <CartesianGrid vertical={false} strokeDasharray="4 4" />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={12}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, 3]}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="docked"
                  stackId="bay"
                  fill="#3983ef"
                  maxBarSize={70}
                />
                <Bar
                  dataKey="empty"
                  stackId="bay"
                  fill="#b9d1f7"
                  maxBarSize={70}
                />
                <Bar
                  dataKey="isolated"
                  stackId="bay"
                  fill="#e7ac59"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={70}
                />
              </BarChart>
            </ChartContainer>
            <div className="chart-legend">
              <span>
                <i style={{ background: "#3983ef" }} />
                Docked
              </span>
              <span>
                <i style={{ background: "#b9d1f7" }} />
                Empty
              </span>
              <span>
                <i style={{ background: "#e7ac59" }} />
                Isolated
              </span>
            </div>
          </section>
        </div>
        <div className="data-notice">
          <Clock3 size={17} />
          <span>
            Charts reflect this shared demo workspace. Historical store
            performance and live sensor telemetry are not connected.
          </span>
        </div>
      </>
    );
  if (view === "maintenance")
    return (
      <>
        <div className="maintenance-banner">
          <span>
            <Wrench size={26} />
          </span>
          <div>
            <h2>Five bays. One clear service view.</h2>
            <p>
              Isolating a bay prevents demo issue and return operations until it
              is restored.
            </p>
          </div>
          <b>{isolated.length} isolated</b>
        </div>
        <section className="surface">
          <div className="section-heading">
            <h2>Station maintenance</h2>
            <span className="demo-chip">Simulated hardware</span>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bay</TableHead>
                <TableHead>Station</TableHead>
                <TableHead>Docked trolley</TableHead>
                <TableHead>Service state</TableHead>
                <TableHead>Isolate bay</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.bays.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <strong>{b.id}</strong>
                  </TableCell>
                  <TableCell>{b.station}</TableCell>
                  <TableCell>{b.cart ?? "Empty"}</TableCell>
                  <TableCell>
                    <span
                      className={
                        "status-pill " + (b.maintenance ? "amber" : "green")
                      }
                    >
                      {b.maintenance ? "Isolated for service" : "In service"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={b.maintenance}
                      disabled={busy}
                      aria-label={`Isolate ${b.id}`}
                      onCheckedChange={(value) =>
                        act("maintenance", { bay: b.id, value })
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
        <section className="surface maintenance-history">
          <div className="section-heading">
            <h2>Recent maintenance events</h2>
          </div>
          {state.events
            .filter((e) => /maintenance|isolat|service/i.test(e.message))
            .slice(0, 8)
            .map((e) => (
              <div className="maintenance-event" key={e.id}>
                <Wrench size={17} />
                <p>{e.message}</p>
                <small>{new Date(e.at).toLocaleString("en-IN")}</small>
              </div>
            ))}
          {!state.events.some((e) =>
            /maintenance|isolat|service/i.test(e.message),
          ) && (
            <p className="empty-copy">
              No bay maintenance changes have been recorded yet.
            </p>
          )}
        </section>
      </>
    );
  if (view === "alerts")
    return (
      <>
        <div className="alert-summary">
          <span
            className={
              (state.summary?.openTasks ?? tasks.length) +
              isolated.length +
              (state.closed.length ? 1 : 0)
                ? "alert-summary-icon"
                : "alert-summary-icon clear"
            }
          >
            <BellIcon
              alert={
                !!(
                  (state.summary?.openTasks ?? tasks.length) +
                  isolated.length +
                  state.closed.length
                )
              }
            />
          </span>
          <div>
            <h2>
              {(state.summary?.openTasks ?? tasks.length) +
                isolated.length +
                (state.closed.length ? 1 : 0)}{" "}
              items need attention
            </h2>
            <p>Open staff requests, bay isolation, and route interruptions.</p>
          </div>
          <a href="/activity" className="button secondary">
            Open activity log <ArrowRight size={16} />
          </a>
        </div>
        <div className="alert-list">
          {state.closed.length > 0 && (
            <section className="surface alert-card">
              <span className="alert-type">
                <Route size={22} />
              </span>
              <div>
                <span className="tiny-label">NAVIGATION</span>
                <h3>Central cross-aisle is closed</h3>
                <p>Shopping routes are taking the available detour.</p>
              </div>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => act("closure", { value: false })}
              >
                Reopen aisle <Check size={16} />
              </button>
            </section>
          )}
          {isolated.map((b) => (
            <section className="surface alert-card" key={b.id}>
              <span className="alert-type">
                <Wrench size={22} />
              </span>
              <div>
                <span className="tiny-label">MAINTENANCE</span>
                <h3>{b.id} is isolated</h3>
                <p>{b.station} station · unavailable for issue and return</p>
              </div>
              <a href="/maintenance" className="button secondary">
                Review bay <ArrowRight size={16} />
              </a>
            </section>
          ))}
          {tasks.map((t) => (
            <StaffTask
              key={t.id}
              task={t}
              accountId={accountId}
              members={members}
              busy={busy}
              act={act}
            />
          ))}
          {!tasks.length && !isolated.length && !state.closed.length && (
            <section className="surface all-clear">
              <CheckCircle2 size={48} />
              <h2>Everything is up to date.</h2>
              <p>New demo requests and interruptions will appear here.</p>
              <a href="/" className="button primary">
                Back to overview <ArrowRight size={16} />
              </a>
            </section>
          )}
        </div>
      </>
    );
  return null;
}
function BellIcon({ alert }: { alert: boolean }) {
  return alert ? <AlertTriangle size={25} /> : <CheckCircle2 size={25} />;
}
