import { X } from "lucide-react";
import { useEffect, useState } from "react";

export function StockInModal({
  open,
  mode = "stock-in",
  products = [],
  initialProduct = null,
  suggestedQty = 10,
  onClose,
  onSubmit,
}) {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(10);
  const [unitCost, setUnitCost] = useState("");
  const [updateCostPrice, setUpdateCostPrice] = useState(false);
  const [adjustType, setAdjustType] = useState("ADJUSTMENT");
  const [quantityChange, setQuantityChange] = useState(1);
  const [referenceId, setReferenceId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const chosen = initialProduct || products[0] || null;
    setProductId(chosen?.id || "");
    setQuantity(suggestedQty > 0 ? suggestedQty : 10);
    setUnitCost(chosen?.costPrice ?? "");
    setUpdateCostPrice(false);
    setAdjustType("ADJUSTMENT");
    setQuantityChange(-1);
    setReferenceId("");
    setNote("");
    setError("");
  }, [open, initialProduct, products, suggestedQty]);

  if (!open) return null;

  const selectedProduct = products.find((p) => p.id === productId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (mode === "stock-in") {
        await onSubmit("stock-in", {
          productId,
          quantity: Number(quantity),
          ...(unitCost !== "" ? { unitCost: Number(unitCost), updateCostPrice } : {}),
          referenceId: referenceId.trim(),
          note: note.trim(),
        });
      } else {
        await onSubmit("adjust", {
          productId,
          quantityChange: Number(quantityChange),
          type: adjustType,
          referenceId: referenceId.trim(),
          note: note.trim(),
        });
      }
      onClose();
    } catch (err) {
      setError(err.message || "Failed to update stock");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="card w-full max-w-md p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-lg font-bold text-ink">
            {mode === "stock-in" ? "Record Stock-In" : "Adjust Stock"}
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

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Product</label>
            <select
              required
              value={productId}
              onChange={(e) => {
                const nextId = e.target.value;
                setProductId(nextId);
                const found = products.find((p) => p.id === nextId);
                if (found) setUnitCost(found.costPrice ?? "");
              }}
              className="input-field"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — Stock: {p.stock} {p.unit}
                </option>
              ))}
            </select>
          </div>

          {selectedProduct && (
            <div className="flex justify-between rounded-lg border border-border bg-navy/60 px-3 py-2 text-xs">
              <span className="text-muted">Current Stock / Reorder Level</span>
              <span className="font-semibold text-ink">
                {selectedProduct.stock} / {selectedProduct.reorderLevel} {selectedProduct.unit}
              </span>
            </div>
          )}

          {mode === "stock-in" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Quantity Added
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Unit Cost (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateCostPrice}
                  onChange={(e) => setUpdateCostPrice(e.target.checked)}
                  className="rounded border-border bg-navy text-primary"
                />
                Update product&apos;s default cost price with this unit cost
              </label>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Supplier Challan / Reference (Optional)
                </label>
                <input
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                  placeholder="e.g., SUP-2026-44"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Note (Optional)</label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Weekly wholesale restock"
                  className="input-field"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Adjustment Type
                  </label>
                  <select
                    value={adjustType}
                    onChange={(e) => setAdjustType(e.target.value)}
                    className="input-field"
                  >
                    <option value="ADJUSTMENT">Audit / Damage</option>
                    <option value="RETURN">Customer Return</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Quantity Change (+/-)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={quantityChange}
                    onChange={(e) => setQuantityChange(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  Reason Note (Required)
                </label>
                <input
                  required
                  minLength={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., 2 damaged packs removed / customer return"
                  className="input-field"
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !productId} className="btn-primary">
              {saving ? "Saving..." : mode === "stock-in" ? "Add Stock" : "Save Adjustment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
