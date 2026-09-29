"use client";
import { clearTrips } from "@/lib/trip-recovery";
import { useEffect, useState, type ReactNode } from "react";
import {
  ShieldCheck,
  UserRound,
  ShoppingBasket,
  ArrowRight,
  Users,
  LockKeyhole,
} from "lucide-react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Viewer } from "@/lib/access";
import type { DemoState } from "@/lib/demo";
import { toast } from "sonner";

export function AccountView({
  viewer,
  state,
  signInLink,
  signOutHref,
  onMode,
  busy,
}: {
  viewer: Viewer;
  state: DemoState;
  signInLink: ReactNode;
  signOutHref: string;
  onMode: (mode: "guest" | "member") => Promise<void>;
  busy: boolean;
}) {
  return (
    <div className="account-grid">
      <section className="surface account-card">
        <span className="account-symbol">
          <UserRound size={27} />
        </span>
        <p className="eyebrow">
          {viewer.account ? "YOUR ACCOUNT" : "GUEST SHOPPING"}
        </p>
        <h2>{viewer.account?.name ?? "A list of your own."}</h2>
        <p>
          {viewer.account?.email ??
            "Browse, plan a route, and ask for help without creating an account."}
        </p>
        {viewer.account && (
          <span className="status-pill blue">
            {viewer.role === "admin"
              ? "Store administrator"
              : viewer.role === "staff"
                ? "Store staff"
                : "Member"}
          </span>
        )}
        <div className="account-detail">
          <ShieldCheck size={19} />
          <p>
            {viewer.shopperMode === "member"
              ? "Your shopping list is saved to your signed-in account."
              : "Your guest list is separate from other shoppers and lasts up to 24 hours on this browser."}
          </p>
        </div>
        <div className="account-actions">
          {viewer.account ? (
            <>
              <button
                className="button primary"
                disabled={busy}
                onClick={() =>
                  onMode(viewer.shopperMode === "member" ? "guest" : "member")
                }
              >
                {viewer.shopperMode === "member"
                  ? "Use guest list"
                  : "Open my saved list"}{" "}
                <ArrowRight size={16} />
              </button>
              <a
                href={signOutHref}
                onClick={clearTrips}
                target="_top"
                className="text-link"
              >
                Sign out
              </a>
            </>
          ) : (
            signInLink
          )}
        </div>
        {!viewer.account && (
          <small>
            Signing in saves a separate member list. Use My shopping lists to
            copy your guest list into your member account.
          </small>
        )}
      </section>
      <section className="surface account-card">
        <span className="account-symbol">
          <ShoppingBasket size={27} />
        </span>
        <p className="eyebrow">
          {viewer.shopperMode === "member"
            ? "SAVED MEMBER LIST"
            : "CURRENT GUEST LIST"}
        </p>
        <h2>{state.list.length} items, your next journey.</h2>
        <p>Checked items stay saved and leave the remaining route.</p>
        <a href="/shop" className="button secondary">
          Open shopping companion <ArrowRight size={16} />
        </a>
        <a href="/lists" className="text-link">
          Manage saved lists & quantities <ArrowRight size={16} />
        </a>
        <div className="account-detail">
          <LockKeyhole size={19} />
          <p>
            Your list is yours. Store staff manage trolley operations; your
            shopping list stays private.
          </p>
        </div>
        {viewer.role === "admin" && (
          <a href="/team" className="text-link">
            Manage store roles <ArrowRight size={16} />
          </a>
        )}
      </section>
      <section className="surface account-history">
        <div className="section-heading">
          <h2>Your member trolley history</h2>
          <span className="number-badge">{state.sessions.length}</span>
        </div>
        {state.sessions.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Trolley</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.sessions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{s.cart}</TableCell>
                  <TableCell>
                    {new Date(s.issuedAt).toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell>
                    {s.returnedAt ? "Returned · " + s.returnBay : "Shopping"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="empty-copy">
            {viewer.shopperMode === "guest"
              ? "Open your saved member list after signing in to see linked trolley sessions."
              : "No trolley has been issued to this member account yet. Anonymous demo sessions are not attached to your account."}
          </p>
        )}
      </section>
    </div>
  );
}
type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: "member" | "staff" | "admin";
};
export function TeamView({ viewer }: { viewer: Viewer }) {
  const [members, setMembers] = useState<TeamMember[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [change, setChange] = useState<{
      member: TeamMember;
      role: "member" | "staff";
    } | null>(null);
  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/team", { cache: "no-store" });
      const data = (await r.json()) as {
        error?: string;
        members: TeamMember[];
      };
      if (!r.ok) throw new Error(data.error);
      setMembers(data.members);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load accounts.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save() {
    if (!change) return;
    setSaving(true);
    try {
      const r = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: change.member.id, role: change.role }),
      });
      const data = (await r.json()) as {
        error?: string;
        members: TeamMember[];
      };
      if (!r.ok) throw new Error(data.error);
      setMembers(data.members);
      setChange(null);
      toast.success("Store access updated.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update access.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="data-notice">
        <Users size={19} />
        <span>
          Manage accounts that have signed in to this store. These roles control
          SmartKart features; they do not invite people to your private hosted
          site.
        </span>
      </div>
      {error && (
        <div className="error-banner">
          {error}
          <button onClick={load}>Retry</button>
        </div>
      )}
      <section className="surface">
        <div className="section-heading">
          <h2>Store accounts</h2>
          <span className="number-badge">{members.length}</span>
        </div>
        {loading ? (
          <p className="empty-copy">Loading store accounts…</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <strong>{m.name}</strong>
                    {m.id === viewer.account?.id && (
                      <small className="muted"> · You</small>
                    )}
                  </TableCell>
                  <TableCell>{m.email}</TableCell>
                  <TableCell>
                    {m.role === "admin" ? (
                      <span className="status-pill blue">Administrator</span>
                    ) : (
                      <Select
                        value={m.role}
                        onValueChange={(role) =>
                          setChange({
                            member: m,
                            role: role as "member" | "staff",
                          })
                        }
                      >
                        <SelectTrigger aria-label={`Role for ${m.name}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="member">Member</SelectItem>
                          <SelectItem value="staff">Staff</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
      <Dialog
        open={!!change}
        onOpenChange={(open) => {
          if (!open && !saving) setChange(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change store access?</DialogTitle>
            <DialogDescription>
              {change?.role === "staff"
                ? `${change.member.name} will be able to manage trolley sessions, tasks, maintenance and store closures.`
                : `${change?.member.name} will keep their member list and history, and lose staff operations access.`}
            </DialogDescription>
          </DialogHeader>
          <button className="button primary" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Confirm role change"}
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
