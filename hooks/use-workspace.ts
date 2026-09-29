"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Viewer } from "@/lib/access";
import type { CatalogueSnapshot, ImportPreview } from "@/lib/products";
import { apiRequest, type WorkspacePayload } from "@/lib/api";
import { requestId } from "@/lib/request";
import { ResponseOrder } from "@/lib/response-order";

export function useWorkspace(
  scope: "shop" | "operations",
  initialViewer: Viewer,
) {
  const [payload, setPayload] = useState<WorkspacePayload | null>(null);
  const [catalogueSnapshot, setCatalogue] = useState<CatalogueSnapshot>({
    products: [],
    revision: 0,
  });
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loadedAt, setLoadedAt] = useState("");
  const current = useRef<WorkspacePayload | null>(null),
    catalogue = useRef<CatalogueSnapshot | null>(null);
  const order = useRef(new ResponseOrder()),
    read = useRef<AbortController | null>(null),
    writing = useRef(false),
    alive = useRef(false);
  const setCatalogueSnapshot = useCallback((next: CatalogueSnapshot) => {
    if (
      !alive.current ||
      (catalogue.current && next.revision < catalogue.current.revision)
    )
      return;
    catalogue.current = next;
    setCatalogue(next);
  }, []);
  const apply = useCallback((ticket: number, data: WorkspacePayload) => {
    if (!alive.current || !order.current.accept(ticket, data)) return false;
    current.current = data;
    setPayload(data);
    setError("");
    setLoadedAt(
      new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    );
    return true;
  }, []);
  const refresh = useCallback(async () => {
    if (writing.current || !alive.current) return;
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    const ticket = order.current.invalidate();
    try {
      const data = await apiRequest<WorkspacePayload>(
        "/api/state?scope=" + scope,
        { signal: controller.signal },
      );
      if (!apply(ticket, data)) return;
      if (
        !catalogue.current ||
        catalogue.current.revision !== data.catalogueRevision
      ) {
        const next = await apiRequest<CatalogueSnapshot>("/api/catalogue", {
          signal: controller.signal,
        });
        if (order.current.current(ticket)) setCatalogueSnapshot(next);
      }
    } catch (e) {
      if (
        !controller.signal.aborted &&
        alive.current &&
        order.current.current(ticket)
      )
        setError(e instanceof Error ? e.message : "Connection interrupted.");
    }
  }, [scope, apply, setCatalogueSnapshot]);
  useEffect(() => {
    alive.current = true;
    void refresh();
    const visible = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void refresh();
    };
    const interval = setInterval(visible, 20000);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      alive.current = false;
      clearInterval(interval);
      read.current?.abort();
      order.current.invalidate();
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh]);
  const mutate = useCallback(
    async (path: string, body: Record<string, unknown>) => {
      if (writing.current)
        throw new Error("Please wait for the current change to finish.");
      writing.current = true;
      setBusy(true);
      read.current?.abort();
      const ticket = order.current.invalidate();
      try {
        const viewer = current.current?.viewer ?? initialViewer;
        const data = await apiRequest<WorkspacePayload>(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestId: requestId(),
            ...(path === "/api/action"
              ? {
                  scope,
                  listRevision: viewer.listRevision,
                  listId: viewer.listId,
                }
              : {}),
            ...body,
          }),
        });
        if (!apply(ticket, data))
          throw new Error("The workspace changed. Refresh before continuing.");
        return data;
      } catch (e) {
        if (alive.current)
          setError(e instanceof Error ? e.message : "Could not save.");
        throw e;
      } finally {
        writing.current = false;
        if (alive.current) {
          setBusy(false);
          void refresh();
        }
      }
    },
    [initialViewer, scope, apply, refresh],
  );
  const act = useCallback(
    async (action: string, values: Record<string, unknown> = {}) => {
      try {
        await mutate("/api/action", { action, ...values });
        return true;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Action failed");
        return false;
      }
    },
    [mutate],
  );
  const saveCatalogue = useCallback(
    async (body: unknown) => {
      if (writing.current)
        throw new Error("Please wait for the current change to finish.");
      writing.current = true;
      setBusy(true);
      read.current?.abort();
      order.current.invalidate();
      try {
        const data = await apiRequest<
          CatalogueSnapshot & { preview: ImportPreview }
        >("/api/catalogue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (data.products) setCatalogueSnapshot(data);
        return data;
      } finally {
        writing.current = false;
        if (alive.current) {
          setBusy(false);
          void refresh();
        }
      }
    },
    [refresh, setCatalogueSnapshot],
  );
  return {
    viewer: payload?.viewer ?? initialViewer,
    members: payload?.members ?? [],
    state: payload?.state ?? null,
    lists: payload?.lists ?? [],
    catalogueSnapshot,
    setCatalogueSnapshot,
    error,
    busy,
    loadedAt,
    refresh,
    act,
    mutate,
    saveCatalogue,
  };
}
