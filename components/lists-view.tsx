"use client";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Viewer } from "@/lib/access";
import type { DemoState } from "@/lib/demo";
import type { ListAction, SavedList } from "@/lib/lists";
import type { Product } from "@/lib/products";
import {
  ArrowRight,
  Check,
  Copy,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
export type { WorkspacePayload as ShopperPayload } from "@/lib/api";
export function ListsView({
  viewer,
  state,
  lists,
  products,
  busy,
  act,
  mutate,
}: {
  viewer: Viewer;
  state: DemoState;
  lists: SavedList[];
  products: Product[];
  busy: boolean;
  act: (action: string, data?: Record<string, unknown>) => Promise<boolean>;
  mutate: (body: Record<string, unknown>) => Promise<unknown>;
}) {
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [dialog, setDialog] = useState<{
      action: ListAction["action"];
      list?: SavedList;
    } | null>(null),
    [name, setName] = useState("");
  const member = viewer.shopperMode === "member",
    disabled = busy || saving;
  const current = lists.find((l) => l.id === viewer.listId);
  async function perform(
    action: ListAction["action"],
    list?: SavedList,
    go = false,
  ) {
    setSaving(true);
    setError("");
    try {
      await mutate({
        action,
        id: list?.id,
        revision: list?.revision,
        name: ["create", "duplicate", "rename", "copy-guest"].includes(action)
          ? name
          : undefined,
      });
      setDialog(null);
      if (go) window.location.assign("/shop");
      else
        toast.success(
          action === "select"
            ? "Active list changed."
            : "Your lists are saved.",
        );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  function open(action: ListAction["action"], list?: SavedList) {
    setDialog({ action, list });
    setError("");
    setName(
      action === "copy-guest"
        ? "From my guest visit"
        : action === "duplicate"
          ? `${list?.name ?? "Shopping list"} · next trip`.slice(0, 60)
          : action === "rename"
            ? (list?.name ?? "")
            : "",
    );
  }
  const titles: Record<ListAction["action"], string> = {
    create: "Create a shopping list",
    rename: "Rename your list",
    duplicate: "Copy for your next trip",
    repeat: "Start another trip?",
    delete: "Delete this saved list?",
    select: "Select list",
    "copy-guest": "Copy your guest list",
  };
  return (
    <div className="lists-workspace">
      <div className="lists-toolbar">
        <div>
          <ShieldCheck size={19} />
          <p>
            {member
              ? "Only you can see these lists. Save up to 20 named lists."
              : "Your guest list lasts up to 24 hours in this browser."}
          </p>
        </div>
        {member ? (
          <div>
            <button
              className="button secondary"
              disabled={disabled}
              onClick={() => open("copy-guest")}
            >
              <Copy size={16} />
              Copy guest list
            </button>
            <button
              className="button primary"
              disabled={disabled || lists.length >= 20}
              onClick={() => open("create")}
            >
              <Plus size={17} />
              New list
            </button>
          </div>
        ) : (
          <a href="/account" className="button primary">
            Sign in for saved lists <ArrowRight size={16} />
          </a>
        )}
      </div>
      {!dialog && error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="saved-lists-grid">
        {lists.map((l) => (
          <section
            key={l.id}
            className={
              "surface saved-list-card " +
              (viewer.listId === l.id ? "selected-list" : "")
            }
          >
            <div className="list-card-top">
              <span className="catalogue-symbol">
                <ShoppingBasket size={24} />
              </span>
              <span
                className={
                  "status-pill " + (viewer.listId === l.id ? "blue" : "neutral")
                }
              >
                {viewer.listId === l.id
                  ? "Active list"
                  : l.isDefault
                    ? "Default"
                    : "Saved"}
              </span>
            </div>
            <h2>{l.name}</h2>
            <p>
              {l.itemCount} products · {l.checkedCount} collected
            </p>
            <div className="list-progress" aria-hidden="true">
              <span
                style={{
                  width: l.itemCount
                    ? `${(l.checkedCount / l.itemCount) * 100}%`
                    : "0%",
                }}
              />
            </div>
            <div className="list-card-actions">
              {member ? (
                <>
                  <button
                    className="small-button"
                    disabled={disabled}
                    onClick={() => perform("select", l, true)}
                  >
                    Shop this list <ArrowRight size={15} />
                  </button>
                  {viewer.listId !== l.id && (
                    <button
                      className="small-button"
                      disabled={disabled}
                      onClick={() => perform("select", l)}
                    >
                      Select
                    </button>
                  )}
                </>
              ) : (
                <a className="small-button" href="/shop">
                  Plan route <ArrowRight size={15} />
                </a>
              )}
            </div>
            {member && (
              <div className="list-tools">
                <button
                  disabled={disabled}
                  title="Rename"
                  aria-label={"Rename " + l.name}
                  onClick={() => open("rename", l)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  disabled={disabled || lists.length >= 20}
                  title="Copy for next trip"
                  aria-label={"Copy " + l.name}
                  onClick={() => open("duplicate", l)}
                >
                  <Copy size={16} />
                </button>
                <button
                  disabled={disabled || l.checkedCount === 0}
                  title="Reset collected items"
                  aria-label={"Repeat " + l.name}
                  onClick={() => open("repeat", l)}
                >
                  <RotateCcw size={16} />
                </button>
                {!l.isDefault && (
                  <button
                    disabled={disabled}
                    title="Delete list"
                    aria-label={"Delete " + l.name}
                    onClick={() => open("delete", l)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <small>
                  Updated{" "}
                  {new Date(l.updatedAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })}
                </small>
              </div>
            )}
          </section>
        ))}
      </div>
      <section className="surface active-list-details">
        <div className="section-heading">
          <div>
            <h2>{current?.name ?? "Your shopping list"}</h2>
            <p>Adjust quantities or mark products collected.</p>
          </div>
          <a href="/shop" className="button secondary">
            <Plus size={16} />
            Add products
          </a>
        </div>
        {!state.list.length ? (
          <div className="lists-empty">
            <ShoppingBasket size={34} />
            <h3>Your next shop starts here.</h3>
            <p>Find your essentials in Shop, or try the demo list.</p>
            <button
              className="button secondary"
              disabled={disabled}
              onClick={() => act("list-demo")}
            >
              Load sample list
            </button>
          </div>
        ) : (
          <div className="saved-list-items">
            {state.list.map((item) => {
              const p = products.find((x) => x.id === item.id);
              return (
                <div
                  className={
                    "saved-list-item " + (item.checked ? "collected" : "")
                  }
                  key={item.id}
                >
                  <Checkbox
                    aria-label={"Mark " + (p?.name ?? item.id) + " collected"}
                    checked={item.checked}
                    disabled={disabled}
                    onCheckedChange={(v) =>
                      act("list-check", { id: item.id, value: v === true })
                    }
                  />
                  <div>
                    <strong>{p?.name ?? item.id}</strong>
                    <small>
                      {p?.active
                        ? `${p.brand} · ${p.aisle} / shelf ${p.shelf}`
                        : "Archived or unavailable · not included in the route"}
                    </small>
                  </div>
                  <Quantity
                    name={p?.name ?? item.id}
                    value={item.quantity ?? 1}
                    disabled={disabled}
                    onChange={(quantity) =>
                      act("list-quantity", { id: item.id, quantity })
                    }
                  />
                  <button
                    className="quiet-icon"
                    aria-label={"Remove " + (p?.name ?? item.id)}
                    disabled={disabled}
                    onClick={() => act("list-remove", { id: item.id })}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <div className="active-list-footer">
          <span>
            Demo estimate · ₹
            {state.list
              .reduce(
                (sum, item) =>
                  sum +
                  (products.find((p) => p.id === item.id && p.active)
                    ?.referencePrice ?? 0) *
                    (item.quantity ?? 1),
                0,
              )
              .toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            <small>
              Uses all available items in this list. Confirm prices at the
              store.
            </small>
          </span>
          <a className="button primary" href="/shop">
            Plan this shop <ArrowRight size={17} />
          </a>
        </div>
      </section>
      <Dialog
        open={!!dialog}
        onOpenChange={(open) => {
          if (!open && !saving) setDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog ? titles[dialog.action] : ""}</DialogTitle>
            <DialogDescription>
              {dialog?.action === "delete"
                ? `“${dialog.list?.name}” and its items will be deleted. Other lists stay saved.`
                : dialog?.action === "repeat"
                  ? "Reset collected checkmarks and keep your products and quantities."
                  : dialog?.action === "duplicate"
                    ? "Create a separate list with the same quantities and fresh checkmarks. Your original list stays saved."
                    : dialog?.action === "copy-guest"
                      ? "Copy the unexpired guest list from this browser into a new member list. Your guest list stays available."
                      : "Give your list a name you will recognise next time."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (dialog) perform(dialog.action, dialog.list);
            }}
          >
            {dialog &&
              ["create", "rename", "duplicate", "copy-guest"].includes(
                dialog.action,
              ) && (
                <label className="editor-field">
                  <span>List name</span>
                  <input
                    autoFocus
                    required
                    maxLength={60}
                    value={name}
                    disabled={saving}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Weekly essentials"
                  />
                </label>
              )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="editor-footer">
              <button
                type="button"
                className="button secondary"
                disabled={saving}
                onClick={() => setDialog(null)}
              >
                Cancel
              </button>
              <button className="button primary" disabled={saving}>
                {saving ? (
                  <RefreshCw size={16} className="spin" />
                ) : (
                  <Check size={16} />
                )}{" "}
                {dialog?.action === "delete"
                  ? "Delete list"
                  : dialog?.action === "repeat"
                    ? "Reset checkmarks"
                    : "Save list"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function Quantity({
  name,
  value,
  disabled,
  onChange,
}: {
  name: string;
  value: number;
  disabled: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <div className="quantity-stepper">
      <button
        disabled={disabled || value <= 1}
        aria-label={"Decrease quantity of " + name}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={13} />
      </button>
      <span aria-label={"Quantity of " + name}>{value}</span>
      <button
        disabled={disabled || value >= 99}
        aria-label={"Increase quantity of " + name}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={13} />
      </button>
    </div>
  );
}
