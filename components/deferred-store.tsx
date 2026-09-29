"use client";
import {
  Component,
  lazy,
  Suspense,
  type ComponentProps,
  type ReactNode,
} from "react";
const Store = lazy(() =>
  import("./interactive-store").then((m) => ({ default: m.InteractiveStore })),
);
class StoreBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">
        The 3D view could not load. Use the 2D map or reload to retry.
      </p>
    ) : (
      this.props.children
    );
  }
}
export function DeferredStore(props: ComponentProps<typeof Store>) {
  return (
    <StoreBoundary>
      <Suspense fallback={<p role="status">Loading 3D map…</p>}>
        <Store {...props} />
      </Suspense>
    </StoreBoundary>
  );
}
