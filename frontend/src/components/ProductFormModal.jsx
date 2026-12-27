import { X } from "lucide-react";
import { useEffect, useState } from "react";

const UNITS = ["pcs", "kg", "g", "L", "ml", "pack"];
const GST_SLABS = [0, 5, 12, 18, 28];
const CATEGORY_SUGGESTIONS = [
  "Groceries",
  "Dairy",
  "Beverages",
  "Snacks",
  "Personal Care",
  "Household",
  "Stationery",
];

const emptyForm = {
  name: "",
  sku: "",
  category: "Groceries",
  unit: "pcs",
  costPrice: "",
  sellingPrice: "",
  gstRate: 0,
  stock: 0,
  reorderLevel: 10,
};

export function ProductFormModal({ open, initialProduct, onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialProduct) {
      setForm({
        name: initialProduct.name,
        sku: initialProduct.sku,
        category: initialProduct.category,
        unit: initialProduct.unit,
        costPrice: initialProduct.costPrice ?? "",
        sellingPrice: initialProduct.sellingPrice ?? "",
        gstRate: initialProduct.gstRate ?? 0,
        stock: initialProduct.stock ?? 0,
        reorderLevel: initialProduct.reorderLevel ?? 10,
      });
    } else {
      setForm(emptyForm);
    }
    setError("");
  }, [initialProduct, open]);

  if (!open) return null;

  const cost = Number(form.costPrice || 0);
  const sell = Number(form.sellingPrice || 0);
  const profitPerUnit = sell - cost;
  const marginPct = sell > 0 ? ((profitPerUnit / sell) * 100).toFixed(1) : "0.0";

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        category: form.category.trim(),
        unit: form.unit,
        costPrice: Number(form.costPrice),
        sellingPrice: Number(form.sellingPrice),
        gstRate: Number(form.gstRate),
        stock: Number(form.stock),
        reorderLevel: Number(form.reorderLevel),
      });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="card w-full max-w-lg p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-lg font-bold text-ink">
            {initialProduct ? "Edit Product" : "Add New Product"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:bg-navy hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-muted">Product Name</label>
              <input
                name="name"
                required
                value={form.name}
                onChange={handleChange}
                placeholder="e.g., Aashirvaad Atta 5kg"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">SKU Code</label>
              <input
                name="sku"
                required
                value={form.sku}
                onChange={handleChange}
                placeholder="ATTA-5KG"
                className="input-field uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Category</label>
              <input
                name="category"
                list="stocksaathi-categories"
                required
                value={form.category}
                onChange={handleChange}
                className="input-field"
              />
              <datalist id="stocksaathi-categories">
                {CATEGORY_SUGGESTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Unit</label>
              <select name="unit" value={form.unit} onChange={handleChange} className="input-field">
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">GST Rate (%)</label>
              <select
                name="gstRate"
                value={form.gstRate}
                onChange={handleChange}
                className="input-field"
              >
                {GST_SLABS.map((slab) => (
                  <option key={slab} value={slab}>
                    {slab}% GST
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Cost Price (₹)</label>
              <input
                name="costPrice"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.costPrice}
                onChange={handleChange}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Selling Price (₹)</label>
              <input
                name="sellingPrice"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.sellingPrice}
                onChange={handleChange}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {initialProduct ? "Current Stock" : "Opening Stock"}
              </label>
              <input
                name="stock"
                type="number"
                min="0"
                required
                value={form.stock}
                onChange={handleChange}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Reorder Level</label>
              <input
                name="reorderLevel"
                type="number"
                min="0"
                required
                value={form.reorderLevel}
                onChange={handleChange}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-navy/60 px-3 py-2 text-xs">
            <span className="text-muted">Estimated Unit Margin</span>
            <span className={profitPerUnit >= 0 ? "font-semibold text-success" : "font-semibold text-danger"}>
              ₹{profitPerUnit.toFixed(2)} ({marginPct}%)
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving..." : initialProduct ? "Update Product" : "Add Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
