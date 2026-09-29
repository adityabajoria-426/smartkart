"use client";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { Session, Task } from "@/lib/demo";
import { StaffTask } from "./staff-task";
type Page = { items: (Task & Session)[]; next: string | null };
export function HistoryPanel({
  kind,
  accountId,
  members,
  busy,
  act,
}: {
  kind: "sessions" | "tasks";
  accountId?: string;
  members: { id: string; name: string }[];
  busy: boolean;
  act: (action: string, values?: Record<string, unknown>) => Promise<boolean>;
}) {
  const [page, setPage] = useState<Page | null>(null),
    [status, setStatus] = useState("all"),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function load(cursor?: string, filter = status) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<Page>(
        "/api/history?" +
          new URLSearchParams({
            kind,
            status: filter,
            ...(cursor ? { cursor } : {}),
          }),
        { signal: controller.signal },
      );
      if (!controller.signal.aborted) setPage(data);
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return (
    <section className="surface history-panel">
      <h2>
        {kind === "tasks"
          ? "Browse all staff requests"
          : "Browse session history"}
      </h2>
      <p>25 records per page. Filters and pages apply to this history panel.</p>
      <label>
        Status{" "}
        <select
          aria-label={kind + " history status"}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void load(undefined, e.target.value);
          }}
        >
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="complete">Completed</option>
        </select>
      </label>
      <button
        className="button secondary"
        disabled={loading}
        onClick={() => load()}
      >
        Load latest {kind}
      </button>
      {error && <p role="alert">{error}</p>}
      {page?.items.map((row) =>
        kind === "tasks" ? (
          <StaffTask
            key={row.id}
            task={row}
            accountId={accountId}
            members={members}
            busy={busy}
            act={async (action, values) => {
              const ok = await act(action, values);
              if (ok) void load();
              return ok;
            }}
          />
        ) : (
          <article key={row.id}>
            <strong>
              {row.cart} · {row.mode}
            </strong>
            <p>
              {new Date(row.issuedAt).toLocaleString()} ·{" "}
              {row.returnedAt ? "Returned to " + row.returnBay : "In use"}
            </p>
          </article>
        ),
      )}
      {page && !page.items.length && <p>No matching records.</p>}
      {page?.next && (
        <button
          className="button secondary"
          disabled={loading}
          onClick={() => load(page.next!)}
        >
          Next 25 {kind}
        </button>
      )}
    </section>
  );
}
