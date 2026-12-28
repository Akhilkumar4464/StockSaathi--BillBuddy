import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  IndianRupee,
  ReceiptIndianRupee,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "../api/client";
import { AiAssistantPanel } from "../components/AiAssistantPanel";

function formatDateInput(date) {
  return new Date(date.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function getPresetDates(days) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (days - 1));
  return { startDate: formatDateInput(start), endDate: formatDateInput(end) };
}

const formatINR = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export function DashboardPage() {
  const initialRange = getPresetDates(30);
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [windowDays, setWindowDays] = useState(7);

  const [summary, setSummary] = useState(null);
  const [byDay, setByDay] = useState([]);
  const [byCategory, setByCategory] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [forecastData, setForecastData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rangeParams = new URLSearchParams({ startDate, endDate });
      const [summaryRes, dayRes, catRes, prodRes, alertsRes, forecastRes] = await Promise.all([
        apiRequest(`/sales/summary?${rangeParams.toString()}`),
        apiRequest(`/sales/by-day?${rangeParams.toString()}`),
        apiRequest(`/sales/by-category?${rangeParams.toString()}`),
        apiRequest(`/sales/by-product?${rangeParams.toString()}&limit=8`),
        apiRequest("/inventory/alerts"),
        apiRequest(`/analytics/forecast?windowDays=${windowDays}`),
      ]);

      setSummary(summaryRes.summary);
      setByDay(dayRes.series);
      setByCategory(catRes.categories);
      setTopProducts(prodRes.products);
      setAlerts(alertsRes.alerts);
      setForecastData(forecastRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, windowDays]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const applyPreset = (days) => {
    const next = getPresetDates(days);
    setStartDate(next.startDate);
    setEndDate(next.endDate);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-ink">Owner Dashboard &amp; AI Insights</h2>
          <p className="text-sm text-muted">
            Code-computed revenue, profit, pandas demand forecasts, and Gemini business insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: "7D", days: 7 },
            { label: "30D", days: 30 },
            { label: "90D", days: 90 },
            { label: "6M", days: 180 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset.days)}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              {preset.label}
            </button>
          ))}
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field w-auto text-xs"
          />
          <span className="text-xs text-muted">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field w-auto text-xs"
          />
        </div>
      </div>

      {summary?.hasDemoData && (
        <div className="rounded-lg border border-accent/35 bg-accent/10 px-4 py-2.5 text-xs text-accent">
          Demo data active: {summary.demoBillCount} sample bill(s) in this range are tagged{" "}
          <span className="font-semibold">isDemo: true</span> for demonstration.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">Total Revenue</span>
            <IndianRupee className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">
            {loading ? "..." : formatINR(summary?.revenue)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {summary?.totalBills || 0} bills · Avg {formatINR(summary?.avgBillValue)}
          </p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">Gross Profit</span>
            <TrendingUp className="h-4 w-4 text-success" />
          </div>
          <p className="mt-2 text-2xl font-bold text-success">
            {loading ? "..." : formatINR(summary?.grossProfit)}
          </p>
          <p className="mt-1 text-xs text-muted">
            Margin: {summary?.profitMarginPct ?? 0}% · {summary?.totalUnitsSold || 0} units sold
          </p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">GST Collected</span>
            <ReceiptIndianRupee className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">
            {loading ? "..." : formatINR(summary?.gstTotal)}
          </p>
          <p className="mt-1 text-xs text-muted">
            CGST {formatINR(summary?.cgstTotal)} + SGST {formatINR(summary?.sgstTotal)}
          </p>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">Low-Stock Alerts</span>
            <AlertTriangle className="h-4 w-4 text-warning" />
          </div>
          <p className="mt-2 text-2xl font-bold text-warning">
            {loading ? "..." : alerts.length}
          </p>
          <Link
            to="/inventory"
            className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            Review inventory <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-ink">Daily Revenue &amp; Gross Profit</h3>
            <span className="text-xs text-muted">
              {startDate} to {endDate}
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={byDay}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2DD4BF" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2DD4BF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4ADE80" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#4ADE80" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#2A3649" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickFormatter={(d) => d.slice(5)}
                />
                <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151E2E",
                    borderColor: "#2A3649",
                    color: "#F1F5F9",
                    borderRadius: "8px",
                  }}
                  formatter={(val) => [`₹${Number(val).toFixed(2)}`, undefined]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#2DD4BF"
                  fill="url(#revGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="Gross Profit"
                  stroke="#4ADE80"
                  fill="url(#profGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold text-ink">Sales by Category</h3>
          </div>
          <div className="h-72 w-full">
            {byCategory.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted">No category sales yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory} layout="vertical" margin={{ left: 10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2A3649" />
                  <XAxis type="number" tick={{ fill: "#94A3B8", fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={90}
                    tick={{ fill: "#F1F5F9", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#151E2E",
                      borderColor: "#2A3649",
                      color: "#F1F5F9",
                      borderRadius: "8px",
                    }}
                    formatter={(val) => [`₹${Number(val).toFixed(0)}`, "Revenue"]}
                  />
                  <Bar dataKey="revenue" fill="#2DD4BF" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Top Products & Low Stock */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-7">
          <div className="border-b border-border px-5 py-3.5">
            <h3 className="text-base font-semibold text-ink">Top Selling Products</h3>
          </div>
          {topProducts.length === 0 ? (
            <p className="p-6 text-sm text-muted">No product sales in this date range.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-navy/50 text-xs uppercase text-muted">
                  <tr>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5 text-right">Units</th>
                    <th className="px-4 py-2.5 text-right">Revenue</th>
                    <th className="px-4 py-2.5 text-right">Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {topProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-ink">{p.name}</div>
                        <div className="text-xs text-muted">{p.category}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {p.unitsSold} {p.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-ink">
                        ₹{p.revenue.toFixed(0)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-success">
                        ₹{p.profit.toFixed(0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h3 className="text-base font-semibold text-ink">Low-Stock Watchlist</h3>
            <Link to="/inventory" className="text-xs text-primary hover:underline">
              Restock in Inventory
            </Link>
          </div>
          {alerts.length === 0 ? (
            <p className="p-6 text-sm text-success">All products are sufficiently stocked.</p>
          ) : (
            <div className="divide-y divide-border max-h-80 overflow-y-auto">
              {alerts.slice(0, 8).map((item) => (
                <div key={item.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium text-ink">{item.name}</p>
                    <p className="text-xs text-muted">
                      Reorder at {item.reorderLevel} {item.unit}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      item.isOutOfStock
                        ? "bg-danger/15 text-danger"
                        : "bg-warning/15 text-warning"
                    }`}
                  >
                    {item.stock} {item.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Python FastAPI + pandas Forecast */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Demand Forecast &amp; Reorder Suggestions (Python pandas)
            </h3>
            <p className="text-xs text-muted">
              {forecastData?.method || "Moving average forecast"} · Shows &ldquo;Not enough
              data&rdquo; for new items with short history.
            </p>
          </div>

          <select
            value={windowDays}
            onChange={(e) => setWindowDays(Number(e.target.value))}
            className="input-field w-auto text-xs"
          >
            <option value={7}>7-Day Moving Avg</option>
            <option value={14}>14-Day Moving Avg</option>
            <option value={30}>30-Day Moving Avg</option>
          </select>
        </div>

        {forecastData && !forecastData.available ? (
          <div className="p-5 text-sm text-warning">{forecastData.error}</div>
        ) : !forecastData || forecastData.forecasts.length === 0 ? (
          <p className="p-6 text-sm text-muted">No active products available for forecasting.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-navy/50 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Avg / Day</th>
                  <th className="px-4 py-3 text-right">Next 7 Days</th>
                  <th className="px-4 py-3 text-right">Next 30 Days</th>
                  <th className="px-4 py-3 text-right">Suggested Reorder</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {forecastData.forecasts.map((f) => (
                  <tr key={f.productId} className="hover:bg-navy/30">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{f.name}</div>
                      <div className="text-xs text-muted">
                        {f.sku} · {f.activeSaleDays} active sale day(s)
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-ink">
                      {f.currentStock} {f.unit}
                    </td>
                    <td className="px-4 py-3 text-right text-muted">
                      {f.status === "ok" ? f.avgDailyDemand : "—"}
                    </td>
                    <td className="px-4 py-3 text-right text-ink">
                      {f.status === "ok" ? `${f.predicted7d} ${f.unit}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-primary">
                      {f.status === "ok" ? `${f.predicted30d} ${f.unit}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {f.status === "ok" ? (
                        f.suggestedReorderQty > 0 ? (
                          <span className="text-warning">
                            +{f.suggestedReorderQty} {f.unit}
                          </span>
                        ) : (
                          <span className="text-success">0</span>
                        )
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {f.status === "not_enough_data" ? (
                        <span className="rounded-full border border-border bg-navy px-2.5 py-0.5 text-xs text-muted">
                          Not enough data
                        </span>
                      ) : f.needsReorder ? (
                        <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-warning">
                          Reorder soon
                        </span>
                      ) : (
                        <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                          Healthy
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Gemini AI Insights & Bilingual Q&A */}
      <AiAssistantPanel startDate={startDate} endDate={endDate} />
    </div>
  );
}
