"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Pencil,
  Download,
  Upload,
  Package,
  MapPin,
  Archive,
  Check,
  RefreshCw,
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
import { Switch } from "@/components/ui/switch";
import { AISLES } from "@/lib/map";
import {
  exportProducts,
  type Product,
  type ProductInput,
  type CatalogueSnapshot,
  type ImportPreview,
} from "@/lib/products";
import { requestId } from "@/lib/request";
import { toast } from "sonner";
const blank: ProductInput = {
  id: "",
  name: "",
  brand: "",
  category: "",
  subcategory: "",
  aisle: "A01",
  shelf: "01",
  referencePrice: 0,
  aliases: "",
  active: true,
};
export function CatalogueView({
  snapshot,
  operator,
  listIds,
  busy,
  onAdd,
  onChange,
  post,
}: {
  snapshot: CatalogueSnapshot;
  operator: boolean;
  listIds: string[];
  busy: boolean;
  onAdd: (id: string) => void;
  onChange: (snapshot: CatalogueSnapshot) => void;
  post: (
    body: unknown,
  ) => Promise<CatalogueSnapshot & { preview: ImportPreview }>;
}) {
  const [query, setQuery] = useState(""),
    [aisle, setAisle] = useState("all"),
    [status, setStatus] = useState("active"),
    [page, setPage] = useState(1);
  const [edit, setEdit] = useState<{
      product: ProductInput;
      create: boolean;
      revision: number;
      original?: Product;
    } | null>(null),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [importOpen, setImportOpen] = useState(false),
    [csv, setCsv] = useState(""),
    [fileName, setFileName] = useState(""),
    [preview, setPreview] = useState<ImportPreview | null>(null),
    [importRevision, setImportRevision] = useState(0);
  const filtered = useMemo(
    () =>
      snapshot.products.filter(
        (p) =>
          (operator
            ? status === "all" || (status === "active" ? p.active : !p.active)
            : p.active) &&
          (aisle === "all" || p.aisle === aisle) &&
          `${p.id} ${p.name} ${p.brand} ${p.category} ${p.subcategory} ${p.aliases} ${p.aisle}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [snapshot, operator, status, aisle, query],
  );
  useEffect(() => {
    setPage(1);
  }, [query, aisle, status]);
  const pages = Math.max(1, Math.ceil(filtered.length / 15)),
    currentPage = Math.min(page, pages);

  async function save() {
    if (!edit) return;
    setSaving(true);
    setError("");
    try {
      const d = await post({ action: "save", ...edit, requestId: requestId() });
      onChange(d);
      toast.success(
        edit.create
          ? "Product added to the demo store."
          : "Product and map location updated.",
      );
      setEdit(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function reviewOrImport(review: boolean) {
    setSaving(true);
    setError("");
    try {
      const d = await post({
        action: "import",
        csv,
        preview: review,
        revision: review ? snapshot.revision : importRevision,
        requestId: requestId(),
      });
      if (review) {
        setPreview(d.preview);
        setImportRevision(d.revision);
      } else {
        onChange(d);
        setImportOpen(false);
        toast.success(`${preview?.total} products imported.`);
      }
    } catch (e) {
      setError((e as Error).message);
      if (!review) setPreview(null);
    } finally {
      setSaving(false);
    }
  }
  function template() {
    const text = exportProducts([
      {
        ...blank,
        id: "DEMO-RICE-01",
        name: "Demo rice 1 kg",
        brand: "SmartKart Demo",
        category: "Rice & grains",
        aisle: "A07",
        referencePrice: 75,
        aliases: "chawal|ચોખા",
      },
    ]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([text], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "SmartKart_Import_Template.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const active = snapshot.products.filter((p) => p.active).length;
  return (
    <div className="catalogue-workspace">
      {operator && (
        <div className="catalogue-summary">
          <div>
            <span className="catalogue-symbol">
              <Package />
            </span>
            <p>
              <strong>{active}</strong>
              <span>Active products</span>
            </p>
          </div>
          <div>
            <span className="catalogue-symbol">
              <MapPin />
            </span>
            <p>
              <strong>
                {
                  new Set(
                    snapshot.products
                      .filter((p) => p.active)
                      .map((p) => p.aisle),
                  ).size
                }
              </strong>
              <span>Mapped departments</span>
            </p>
          </div>
          <div>
            <span className="catalogue-symbol">
              <Archive />
            </span>
            <p>
              <strong>{snapshot.products.length - active}</strong>
              <span>Archived products</span>
            </p>
          </div>
        </div>
      )}
      <section className="surface catalogue-surface">
        <div className="catalogue-actions">
          <div>
            <h2>{operator ? "Store catalogue" : "Find your essentials"}</h2>
            <p>
              Demo prices and shelf locations. Changes feed directly into
              shopping routes.
            </p>
          </div>
          <div>
            <a href="/api/catalogue?format=csv" className="button secondary">
              <Download size={16} />
              Export CSV
            </a>
            {operator && (
              <>
                <button
                  className="button secondary"
                  onClick={() => {
                    setImportOpen(true);
                    setError("");
                    setCsv("");
                    setFileName("");
                    setPreview(null);
                  }}
                >
                  <Upload size={16} />
                  Import CSV
                </button>
                <button
                  className="button primary"
                  onClick={() => {
                    setEdit({
                      product: { ...blank },
                      create: true,
                      revision: snapshot.revision,
                    });
                    setError("");
                  }}
                >
                  <Plus size={17} />
                  Add product
                </button>
              </>
            )}
          </div>
        </div>
        <div className="catalogue-toolbar">
          <label className="search-box">
            <Search size={18} />
            <input
              aria-label="Search catalogue"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Product, brand, ID or alias…"
            />
          </label>
          <Select value={aisle} onValueChange={setAisle}>
            <SelectTrigger aria-label="Filter department">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {AISLES.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.id} · {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {operator && (
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger aria-label="Product status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active products</SelectItem>
                <SelectItem value="archived">Archived products</SelectItem>
                <SelectItem value="all">All products</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Aisle / shelf</TableHead>
              <TableHead>Demo price</TableHead>
              {operator && <TableHead>Last updated</TableHead>}
              <TableHead className="right">
                {operator ? "Manage" : "My list"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered
              .slice((currentPage - 1) * 15, currentPage * 15)
              .map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="catalogue-product">
                      <span
                        className="catalogue-symbol"
                        style={{
                          background: AISLES.find((a) => a.id === p.aisle)
                            ?.color,
                        }}
                      >
                        <Package size={20} />
                      </span>
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          {p.brand} · {p.id}
                        </small>
                        {!p.active && (
                          <span className="status-pill neutral">Archived</span>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <a href={"/map?aisle=" + p.aisle} className="aisle-tag">
                      {p.aisle}
                    </a>
                    <span className="muted"> / {p.shelf}</span>
                  </TableCell>
                  <TableCell>
                    ₹
                    {p.referencePrice.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </TableCell>
                  {operator && (
                    <TableCell>
                      <span className="catalogue-updated">
                        {p.revision === 0 && p.sourceIndex !== null
                          ? "Demo seed"
                          : new Date(p.updatedAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                            })}
                        <small>
                          {p.revision === 0 && p.sourceIndex !== null
                            ? "Historical reference"
                            : p.revision === 0
                              ? "Staff added"
                              : "Staff edited"}
                        </small>
                      </span>
                    </TableCell>
                  )}
                  <TableCell className="right">
                    <div className="row-actions">
                      {operator && (
                        <button
                          className="small-button"
                          aria-label={"Edit " + p.name}
                          onClick={() => {
                            setEdit({
                              product: { ...p },
                              create: false,
                              revision: snapshot.revision,
                              original: p,
                            });
                            setError("");
                          }}
                        >
                          <Pencil size={15} />
                          Edit
                        </button>
                      )}
                      <button
                        className="small-button"
                        aria-label={"Add " + p.name + " to list"}
                        disabled={busy || !p.active || listIds.includes(p.id)}
                        onClick={() => onAdd(p.id)}
                      >
                        {listIds.includes(p.id) ? (
                          <Check size={15} />
                        ) : (
                          <Plus size={15} />
                        )}
                        <span>{listIds.includes(p.id) ? "Added" : "Add"}</span>
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
        {!filtered.length && (
          <p className="empty-copy">
            No matching products. Try a different search or filter.
          </p>
        )}
        <div className="pagination">
          <span>
            {filtered.length} products · page {currentPage} of {pages}
          </span>
          <div>
            <button
              className="small-button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </button>
            <button
              className="small-button"
              disabled={currentPage >= pages}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
      <p className="catalogue-footnote">
        The original 480-product Kaggle sample is retained with its attribution.
        Prices are demonstration references; shelf labels identify positions
        within a department.
      </p>
      <Dialog
        open={!!edit}
        onOpenChange={(open) => {
          if (!open && !saving) setEdit(null);
        }}
      >
        <DialogContent className="catalogue-dialog">
          <DialogHeader>
            <DialogTitle>
              {edit?.create ? "Add a demo product" : "Edit product"}
            </DialogTitle>
            <DialogDescription>
              Assign a mapped aisle and a shelf label. The route ends in that
              department, not at an exact shelf coordinate.
            </DialogDescription>
          </DialogHeader>
          {edit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <div className="editor-grid">
                {(
                  [
                    "id",
                    "name",
                    "brand",
                    "category",
                    "subcategory",
                    "shelf",
                    "aliases",
                  ] as const
                ).map((key) => (
                  <label
                    className={
                      key === "name" || key === "aliases"
                        ? "editor-field wide"
                        : "editor-field"
                    }
                    key={key}
                  >
                    <span>
                      {
                        {
                          id: "Product ID",
                          name: "Product name",
                          brand: "Brand",
                          category: "Category",
                          subcategory: "Subcategory",
                          shelf: "Shelf label",
                          aliases: "Search aliases · separate with |",
                        }[key]
                      }
                    </span>
                    <input
                      required={!["subcategory", "aliases"].includes(key)}
                      disabled={saving || (key === "id" && !edit.create)}
                      maxLength={
                        key === "name"
                          ? 180
                          : key === "aliases"
                            ? 240
                            : key === "id"
                              ? 64
                              : key === "shelf"
                                ? 24
                                : 100
                      }
                      value={edit.product[key]}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          product: { ...edit.product, [key]: e.target.value },
                        })
                      }
                    />
                  </label>
                ))}
                <label className="editor-field">
                  <span>Aisle</span>
                  <Select
                    value={edit.product.aisle}
                    onValueChange={(aisle) =>
                      setEdit({ ...edit, product: { ...edit.product, aisle } })
                    }
                    disabled={saving}
                  >
                    <SelectTrigger aria-label="Product aisle">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AISLES.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.id} · {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <label className="editor-field">
                  <span>Demo price (₹)</span>
                  <input
                    required
                    type="number"
                    min="0"
                    max="1000000"
                    step="0.01"
                    disabled={saving}
                    value={edit.product.referencePrice}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        product: {
                          ...edit.product,
                          referencePrice: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>
              </div>
              <div className="editor-status">
                <div>
                  <strong>Available in catalogue</strong>
                  <p>
                    Archived products stay in saved lists and are excluded from
                    routes.
                  </p>
                </div>
                <Switch
                  aria-label="Product available"
                  checked={edit.product.active}
                  disabled={saving}
                  onCheckedChange={(active) =>
                    setEdit({ ...edit, product: { ...edit.product, active } })
                  }
                />
              </div>
              {edit.original && (
                <p className="catalogue-footnote">
                  Source: {edit.original.source}. Original attribution is
                  preserved when edited.
                </p>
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
                  onClick={() => setEdit(null)}
                >
                  Cancel
                </button>
                <button className="button primary" disabled={saving}>
                  {saving ? (
                    <RefreshCw className="spin" size={16} />
                  ) : (
                    <Check size={16} />
                  )}
                  Save product
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={importOpen}
        onOpenChange={(open) => {
          if (!saving) setImportOpen(open);
        }}
      >
        <DialogContent className="catalogue-dialog">
          <DialogHeader>
            <DialogTitle>Import your catalogue</DialogTitle>
            <DialogDescription>
              Up to 500 rows per file. Matching product IDs are updated; new IDs
              are added. Rows absent from the file stay unchanged.
            </DialogDescription>
          </DialogHeader>
          <button
            className="button secondary template-download"
            onClick={template}
          >
            <Download size={16} />
            Download example CSV
          </button>
          <label className="csv-drop">
            <Upload size={25} />
            <strong>{fileName || "Choose a CSV file"}</strong>
            <span>UTF-8 · under 1 MB · aisles A01–A24</span>
            <input
              type="file"
              accept=".csv,text/csv"
              aria-label="Catalogue CSV file"
              disabled={saving}
              onChange={async (e) => {
                setPreview(null);
                setError("");
                setCsv("");
                const file = e.target.files?.[0];
                if (!file) return;
                setFileName(file.name);
                if (file.size > 1000000) {
                  setError("Choose a CSV smaller than 1 MB.");
                  return;
                }
                try {
                  setCsv(await file.text());
                } catch {
                  setError("Could not read this file. Try again.");
                }
              }}
            />
          </label>
          {preview && (
            <div className="import-review" aria-live="polite">
              <h3>
                {preview.errors.length
                  ? "Fix the file before importing"
                  : "Ready for review"}
              </h3>
              <p>
                {preview.total} rows · {preview.creates} new · {preview.updates}{" "}
                existing · {preview.errors.length} errors
              </p>
              {preview.errors.length ? (
                <ul>
                  {preview.errors.slice(0, 10).map((e, i) => (
                    <li key={i}>
                      <strong>{e.row ? "Row " + e.row + ": " : ""}</strong>
                      {e.message}
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <div className="preview-products">
                    {preview.rows.slice(0, 5).map((p) => (
                      <div key={p.id}>
                        <span>{p.name}</span>
                        <strong>
                          {p.aisle} / {p.shelf}
                        </strong>
                      </div>
                    ))}
                  </div>
                  <p>
                    All rows save together. Archived rows use{" "}
                    <code>active=false</code>.
                  </p>
                </>
              )}
            </div>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="editor-footer">
            <button
              className="button secondary"
              disabled={saving || !csv}
              onClick={() => reviewOrImport(true)}
            >
              {saving ? (
                <RefreshCw size={16} className="spin" />
              ) : (
                <Search size={16} />
              )}
              Validate file
            </button>
            <button
              className="button primary"
              disabled={saving || !preview || !!preview.errors.length}
              onClick={() => reviewOrImport(false)}
            >
              <Upload size={16} />
              Import {preview?.total ?? ""} products
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
