import type { Viewer } from "./access";
import type { DemoState } from "./demo";
import type { SavedList } from "./lists";
export type WorkspacePayload = {
  viewer: Viewer;
  state: DemoState;
  lists: SavedList[];
  revision: number;
  catalogueRevision: number;
  members?: { id: string; name: string }[];
};
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () =>
      controller.abort(
        new Error(
          "The request timed out. Check the current status before repeating an action.",
        ),
      ),
    15000,
  );
  const abort = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener("abort", abort, { once: true });
  if (options.signal?.aborted) abort();
  try {
    const response = await fetch(path, {
      ...options,
      cache: "no-store",
      signal: controller.signal,
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok)
      throw new Error(data.error ?? "The request could not be completed.");
    return data as T;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abort);
  }
}
