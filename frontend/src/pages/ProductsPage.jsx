import { AlertTriangle, Edit3, Package, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { ProductFormModal } from "../components/ProductFormModal";
import { useAuth } from "../context/AuthContext";

export function ProductsPage() {
  const { isOwner } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState({ totalProducts: 0, lowStockCount: 0, outOfStockCount: 0 });

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (category) params.set("category", category);
      if (lowStockOnly) params.set("lowStock", "true");
      params.set("limit", "100");

      const data = await apiRequest(`/products?${params.toString()}`);
      setProducts(data.products);
      setCategories(data.categories);
      setSummary(data.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [query, category, lowStockOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const handleSave = async (payload) => {
    if (editingProduct) {
      await apiRequest(`/products/${editingProduct.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } else {
      await apiRequest("/products", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
    await loadProducts();
  };

  const handleDelete = async (id) => {
    setError("");
    try {
      await apiRequest(`/products/${id}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-ink">Products &amp; Stock</h2>
          <p className="text-sm text-muted">
            {isOwner
              ? "Manage SKUs, cost & selling prices, GST slabs, and reorder thresholds."
              : "Read-only stock and selling price catalog for billing."}
          </p>
        </div>

        {isOwner && (
          <button
            onClick={() => {
              setEditingProduct(null);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs text-muted">Active SKUs</p>
          <p className="mt-1 text-2xl font-bold text-ink">{summary.totalProducts}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Low Stock Alerts</p>
          <p className="mt-1 text-2xl font-bold text-warning">{summary.lowStockCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Out of Stock</p>
          <p className="mt-1 text-2xl font-bold text-danger">{summary.outOfStockCount}</p>
        </div>
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by product name, SKU, or category..."
            className="input-field pl-9"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="input-field w-auto min-w-[160px]"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setLowStockOnly((prev) => !prev)}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            lowStockOnly
              ? "border-warning bg-warning/15 text-warning"
              : "border-border bg-navy/60 text-muted hover:text-ink"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Low Stock Only
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-muted">Loading products...</p>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
            <Package className="h-8 w-8 text-muted" />
            <p className="text-sm font-medium text-ink">No matching products found</p>
            <p className="text-xs text-muted">
              {isOwner
                ? "Click 'Add Product' to add your first item or adjust your filters."
                : "Ask the shop owner to add products or clear your search filter."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-navy/50 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Product / SKU</th>
                  <th className="px-4 py-3">Category</th>
                  {isOwner && <th className="px-4 py-3 text-right">Cost (₹)</th>}
                  <th className="px-4 py-3 text-right">Selling (₹)</th>
                  <th className="px-4 py-3 text-right">GST</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Reorder At</th>
                  {isOwner && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-navy/30">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{p.name}</div>
                      <div className="text-xs text-muted">
                        {p.sku} · {p.unit}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">{p.category}</td>
                    {isOwner && (
                      <td className="px-4 py-3 text-right text-muted">
                        ₹{Number(p.costPrice).toFixed(2)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right font-semibold text-ink">
                      ₹{Number(p.sellingPrice).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right text-muted">{p.gstRate}%</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.isOutOfStock
                            ? "bg-danger/15 text-danger"
                            : p.isLowStock
                            ? "bg-warning/15 text-warning"
                            : "bg-success/15 text-success"
                        }`}
                      >
                        {p.stock} {p.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-muted">
                      {p.reorderLevel} {p.unit}
                    </td>
                    {isOwner && (
                      <td className="px-4 py-3 text-right">
                        {confirmDeleteId === p.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => handleDelete(p.id)}
                              className="rounded bg-danger/20 px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/30"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-muted hover:text-ink"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => {
                                setEditingProduct(p);
                                setModalOpen(true);
                              }}
                              title="Edit product"
                              className="rounded-lg p-1.5 text-muted hover:bg-navy hover:text-primary"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(p.id)}
                              title="Archive product"
                              className="rounded-lg p-1.5 text-muted hover:bg-navy hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProductFormModal
        open={modalOpen}
        initialProduct={editingProduct}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
