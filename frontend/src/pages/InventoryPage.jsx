import { AlertTriangle, ArrowDownUp, History, PackagePlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { StockInModal } from "../components/StockInModal";

const MOVEMENT_BADGES = {
  STOCK_IN: "bg-success/15 text-success",
  SALE: "bg-primary/15 text-primary",
  ADJUSTMENT: "bg-warning/15 text-warning",
  RETURN: "bg-accent/15 text-accent",
};

export function InventoryPage() {
  const [products, setProducts] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [alertStats, setAlertStats] = useState({ totalAlerts: 0, outOfStockCount: 0 });
  const [movements, setMovements] = useState([]);
  const [totalMovements, setTotalMovements] = useState(0);

  const [filterProductId, setFilterProductId] = useState("");
  const [filterType, setFilterType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalState, setModalState] = useState({
    open: false,
    mode: "stock-in",
    product: null,
    suggestedQty: 10,
  });

  const loadInventoryData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const movParams = new URLSearchParams({ limit: "50" });
      if (filterProductId) movParams.set("productId", filterProductId);
      if (filterType) movParams.set("type", filterType);
      if (startDate) movParams.set("startDate", startDate);
      if (endDate) movParams.set("endDate", endDate);

      const [productsRes, alertsRes, movementsRes] = await Promise.all([
        apiRequest("/products?limit=200"),
        apiRequest("/inventory/alerts"),
        apiRequest(`/inventory/movements?${movParams.toString()}`),
      ]);

      setProducts(productsRes.products);
      setAlerts(alertsRes.alerts);
      setAlertStats({
        totalAlerts: alertsRes.totalAlerts,
        outOfStockCount: alertsRes.outOfStockCount,
      });
      setMovements(movementsRes.movements);
      setTotalMovements(movementsRes.pagination.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filterProductId, filterType, startDate, endDate]);

  useEffect(() => {
    loadInventoryData();
  }, [loadInventoryData]);

  const handleStockSubmit = async (mode, payload) => {
    const endpoint = mode === "stock-in" ? "/inventory/stock-in" : "/inventory/adjust";
    await apiRequest(endpoint, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    await loadInventoryData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-ink">Inventory &amp; Alerts</h2>
          <p className="text-sm text-muted">
            Monitor low-stock alerts, log supplier stock-in deliveries, and audit every stock movement.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={products.length === 0}
            onClick={() =>
              setModalState({ open: true, mode: "adjust", product: null, suggestedQty: 1 })
            }
            className="btn-secondary"
          >
            <ArrowDownUp className="h-4 w-4" />
            Adjust Stock
          </button>
          <button
            type="button"
            disabled={products.length === 0}
            onClick={() =>
              setModalState({ open: true, mode: "stock-in", product: null, suggestedQty: 10 })
            }
            className="btn-primary"
          >
            <PackagePlus className="h-4 w-4" />
            Stock In
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs text-muted">Low-Stock Alerts</p>
          <p className="mt-1 text-2xl font-bold text-warning">{alertStats.totalAlerts}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Out of Stock</p>
          <p className="mt-1 text-2xl font-bold text-danger">{alertStats.outOfStockCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Logged Stock Movements</p>
          <p className="mt-1 text-2xl font-bold text-ink">{totalMovements}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* Low Stock Alerts */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <h3 className="text-base font-semibold text-ink">Low-Stock &amp; Reorder Alerts</h3>
          </div>
          <span className="text-xs text-muted">{alerts.length} item(s) need attention</span>
        </div>

        {alerts.length === 0 ? (
          <p className="p-6 text-sm text-success">
            All active products are currently above their reorder levels.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-navy/50 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Product / SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Current Stock</th>
                  <th className="px-4 py-3 text-right">Reorder Level</th>
                  <th className="px-4 py-3 text-right">Suggested Restock</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {alerts.map((item) => (
                  <tr key={item.id} className="hover:bg-navy/30">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{item.name}</div>
                      <div className="text-xs text-muted">{item.sku}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">{item.category}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.isOutOfStock
                            ? "bg-danger/15 text-danger"
                            : "bg-warning/15 text-warning"
                        }`}
                      >
                        {item.stock} {item.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-muted">
                      {item.reorderLevel} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-primary">
                      +{item.suggestedRestockQty} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setModalState({
                            open: true,
                            mode: "stock-in",
                            product: item,
                            suggestedQty: item.suggestedRestockQty,
                          })
                        }
                        className="btn-primary px-3 py-1 text-xs"
                      >
                        Restock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Movement History */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold text-ink">Stock History</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterProductId}
              onChange={(e) => setFilterProductId(e.target.value)}
              className="input-field w-auto text-xs"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="input-field w-auto text-xs"
            >
              <option value="">All Types</option>
              <option value="STOCK_IN">STOCK_IN</option>
              <option value="SALE">SALE</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
              <option value="RETURN">RETURN</option>
            </select>

            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field w-auto text-xs"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field w-auto text-xs"
            />
          </div>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-muted">Loading movement history...</p>
        ) : movements.length === 0 ? (
          <p className="p-6 text-sm text-muted">No stock movements match the selected filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-navy/50 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-4 py-3 text-right">Before → After</th>
                  <th className="px-4 py-3">Reference / Note</th>
                  <th className="px-4 py-3">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-navy/30">
                    <td className="px-4 py-3 text-xs text-muted">
                      {new Date(m.createdAt).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{m.product?.name || "Deleted SKU"}</div>
                      <div className="text-xs text-muted">{m.product?.sku || "-"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          MOVEMENT_BADGES[m.type] || "bg-navy text-ink"
                        }`}
                      >
                        {m.type}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold ${
                        m.quantityChange >= 0 ? "text-success" : "text-danger"
                      }`}
                    >
                      {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}{" "}
                      {m.product?.unit || ""}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-muted">
                      {m.previousStock} → <span className="text-ink font-medium">{m.newStock}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {m.referenceId ? <span className="text-ink">{m.referenceId} · </span> : null}
                      {m.note || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {m.performedBy?.name || "System"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <StockInModal
        open={modalState.open}
        mode={modalState.mode}
        products={products}
        initialProduct={modalState.product}
        suggestedQty={modalState.suggestedQty}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        onSubmit={handleStockSubmit}
      />
    </div>
  );
}
