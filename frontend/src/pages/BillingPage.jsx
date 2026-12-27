import { Minus, Plus, ReceiptIndianRupee, Search, ShoppingCart, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api/client";
import { InvoicePrintModal } from "../components/InvoicePrintModal";
import { useAuth } from "../context/AuthContext";

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function BillingPage() {
  const { shopSettings } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [cart, setCart] = useState([]);
  const [billDiscountType, setBillDiscountType] = useState("none");
  const [billDiscountValue, setBillDiscountValue] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savedBill, setSavedBill] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const params = new URLSearchParams({ limit: "150" });
      if (query.trim()) params.set("q", query.trim());
      if (category) params.set("category", category);
      const data = await apiRequest(`/products?${params.toString()}`);
      setProducts(data.products);
      setCategories(data.categories);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingProducts(false);
    }
  }, [query, category]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 180);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const addToCart = (product) => {
    setError("");
    if (product.stock <= 0) return;

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          setError(`Only ${product.stock} ${product.unit} available for ${product.name}`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { product, qty: 1, lineDiscount: 0 }];
    });
  };

  const updateCartQty = (productId, nextQty) => {
    setError("");
    const parsed = Math.max(1, Number(nextQty) || 1);
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const clamped = Math.min(parsed, item.product.stock);
        if (parsed > item.product.stock) {
          setError(`Max available stock for ${item.product.name} is ${item.product.stock}`);
        }
        return { ...item, qty: clamped };
      })
    );
  };

  const updateLineDiscount = (productId, discount) => {
    const val = Math.max(0, Number(discount) || 0);
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const maxDisc = round2(item.product.sellingPrice * item.qty);
        return { ...item, lineDiscount: Math.min(val, maxDisc) };
      })
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Live preview matching backend calculateBillTotals formula
  const preview = useMemo(() => {
    const lines = cart.map((item) => {
      const gross = round2(item.product.sellingPrice * item.qty);
      const disc = Math.min(round2(item.lineDiscount || 0), gross);
      return { ...item, netLine: round2(gross - disc) };
    });
    const subtotal = round2(lines.reduce((s, l) => s + l.netLine, 0));

    let billDiscountAmount = 0;
    const rawVal = Number(billDiscountValue || 0);
    if (billDiscountType === "percent") {
      billDiscountAmount = round2((subtotal * Math.min(100, Math.max(0, rawVal))) / 100);
    } else if (billDiscountType === "flat") {
      billDiscountAmount = round2(Math.min(subtotal, Math.max(0, rawVal)));
    }

    let remaining = billDiscountAmount;
    let taxableTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;

    lines.forEach((line, idx) => {
      let alloc = 0;
      if (billDiscountAmount > 0 && subtotal > 0) {
        if (idx === lines.length - 1) {
          alloc = round2(remaining);
        } else {
          alloc = round2((line.netLine / subtotal) * billDiscountAmount);
          remaining = round2(remaining - alloc);
        }
      }
      const taxable = round2(Math.max(0, line.netLine - alloc));
      const gst = round2((taxable * line.product.gstRate) / 100);
      const cgst = round2(gst / 2);
      const sgst = round2(gst - cgst);

      taxableTotal = round2(taxableTotal + taxable);
      cgstTotal = round2(cgstTotal + cgst);
      sgstTotal = round2(sgstTotal + sgst);
    });

    const gstTotal = round2(cgstTotal + sgstTotal);
    const grandTotal = round2(taxableTotal + gstTotal);

    return { subtotal, billDiscountAmount, taxableTotal, cgstTotal, sgstTotal, gstTotal, grandTotal };
  }, [cart, billDiscountType, billDiscountValue]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setError("");
    setSubmitting(true);
    try {
      const payload = {
        items: cart.map((item) => ({
          productId: item.product.id,
          qty: item.qty,
          lineDiscount: round2(item.lineDiscount || 0),
        })),
        billDiscountType,
        billDiscountValue: billDiscountType === "none" ? 0 : Number(billDiscountValue || 0),
        paymentMethod,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
      };

      const data = await apiRequest("/bills", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setSavedBill(data.bill);
      setCart([]);
      setBillDiscountType("none");
      setBillDiscountValue(0);
      setCustomerName("");
      setCustomerPhone("");
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-ink">POS Billing</h2>
        <p className="text-sm text-muted">
          Add items, apply discounts &amp; Indian GST, deduct stock safely, and print PDF invoices.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Product Picker */}
        <div className="space-y-4 lg:col-span-7">
          <div className="card flex flex-wrap gap-3 p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search SKU or product name..."
                className="input-field pl-9"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field w-auto min-w-[150px]"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {loadingProducts ? (
            <div className="card p-8 text-center text-sm text-muted">Loading catalog...</div>
          ) : products.length === 0 ? (
            <div className="card p-8 text-center text-sm text-muted">
              No products found. Ask the shop owner to add products first.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((p) => {
                const disabled = p.stock <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => addToCart(p)}
                    className={`card flex flex-col justify-between p-4 text-left transition ${
                      disabled
                        ? "opacity-45 cursor-not-allowed"
                        : "hover:border-primary/70 hover:bg-surface/90"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-ink line-clamp-2">{p.name}</span>
                        <span className="shrink-0 rounded bg-navy px-1.5 py-0.5 text-[10px] text-muted">
                          {p.gstRate}% GST
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {p.sku} · {p.category}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                      <span className="text-base font-bold text-primary">
                        ₹{Number(p.sellingPrice).toFixed(2)}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          p.isOutOfStock
                            ? "text-danger"
                            : p.isLowStock
                            ? "text-warning"
                            : "text-success"
                        }`}
                      >
                        {p.stock} {p.unit}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart & Checkout */}
        <form onSubmit={handleCheckout} className="card flex flex-col p-5 lg:col-span-5 h-fit">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-primary" />
              <h3 className="text-base font-bold text-ink">Current Bill</h3>
            </div>
            <span className="text-xs text-muted">{cart.length} item(s)</span>
          </div>

          {cart.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">
              Click products on the left to add them to the bill.
            </p>
          ) : (
            <div className="my-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {cart.map((item) => {
                const gross = item.product.sellingPrice * item.qty;
                return (
                  <div
                    key={item.product.id}
                    className="rounded-lg border border-border bg-navy/60 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-ink">{item.product.name}</p>
                        <p className="text-xs text-muted">
                          ₹{item.product.sellingPrice.toFixed(2)} · {item.product.gstRate}% GST
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, item.qty - 1)}
                          className="rounded border border-border p-1 text-muted hover:text-ink"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={item.product.stock}
                          value={item.qty}
                          onChange={(e) => updateCartQty(item.product.id, e.target.value)}
                          className="w-14 rounded border border-border bg-surface px-2 py-1 text-center text-xs text-ink"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, item.qty + 1)}
                          className="rounded border border-border p-1 text-muted hover:text-ink"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-muted">Disc ₹</span>
                        <input
                          type="number"
                          min="0"
                          max={gross}
                          step="0.5"
                          value={item.lineDiscount}
                          onChange={(e) => updateLineDiscount(item.product.id, e.target.value)}
                          className="w-16 rounded border border-border bg-surface px-2 py-1 text-right text-xs text-ink"
                        />
                      </div>

                      <span className="text-sm font-semibold text-ink">
                        ₹{Math.max(0, gross - item.lineDiscount).toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-3 border-t border-border pt-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-muted">Bill Discount</label>
                <select
                  value={billDiscountType}
                  onChange={(e) => {
                    setBillDiscountType(e.target.value);
                    if (e.target.value === "none") setBillDiscountValue(0);
                  }}
                  className="input-field"
                >
                  <option value="none">No Discount</option>
                  <option value="flat">Flat (₹)</option>
                  <option value="percent">Percent (%)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">Discount Value</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  disabled={billDiscountType === "none"}
                  value={billDiscountValue}
                  onChange={(e) => setBillDiscountValue(e.target.value)}
                  className="input-field disabled:opacity-40"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-muted">Customer (Optional)</label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">Phone (Optional)</label>
                <input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="9876543210"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted">Payment Method</label>
              <div className="grid grid-cols-4 gap-2">
                {["CASH", "UPI", "CARD", "CREDIT"].map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                      paymentMethod === method
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-navy/60 text-muted hover:text-ink"
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-navy/60 p-3 text-xs space-y-1">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>₹{preview.subtotal.toFixed(2)}</span>
              </div>
              {preview.billDiscountAmount > 0 && (
                <div className="flex justify-between text-warning">
                  <span>Bill Discount</span>
                  <span>-₹{preview.billDiscountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted">
                <span>Taxable Value</span>
                <span>₹{preview.taxableTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>CGST + SGST</span>
                <span>
                  ₹{preview.cgstTotal.toFixed(2)} + ₹{preview.sgstTotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-ink">
                <span>Grand Total</span>
                <span className="text-primary">₹{preview.grandTotal.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || submitting}
              className="btn-primary w-full py-2.5"
            >
              <ReceiptIndianRupee className="h-4 w-4" />
              {submitting ? "Saving Bill..." : "Save & Generate Invoice"}
            </button>
          </div>
        </form>
      </div>

      <InvoicePrintModal
        bill={savedBill}
        shopSettings={shopSettings}
        onClose={() => setSavedBill(null)}
      />
    </div>
  );
}
