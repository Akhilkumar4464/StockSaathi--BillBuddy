import { FileSpreadsheet, Printer, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { InvoicePrintModal } from "../components/InvoicePrintModal";
import { useAuth } from "../context/AuthContext";

export function BillsHistoryPage() {
  const { isOwner, shopSettings } = useAuth();
  const [bills, setBills] = useState([]);
  const [invoiceQuery, setInvoiceQuery] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBill, setSelectedBill] = useState(null);

  const loadBills = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (invoiceQuery.trim()) params.set("invoice", invoiceQuery.trim());
      if (paymentMethod) params.set("paymentMethod", paymentMethod);
      const data = await apiRequest(`/bills?${params.toString()}`);
      setBills(data.bills);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [invoiceQuery, paymentMethod]);

  useEffect(() => {
    const timer = setTimeout(loadBills, 200);
    return () => clearTimeout(timer);
  }, [loadBills]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">Bills History</h2>
        <p className="text-sm text-muted">
          {isOwner
            ? "Search all saved GST invoices and reprint or download PDFs."
            : "View and reprint today's bills or invoices you created."}
        </p>
      </div>

      <div className="card flex flex-wrap gap-3 p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            value={invoiceQuery}
            onChange={(e) => setInvoiceQuery(e.target.value)}
            placeholder="Search by invoice number (e.g., INV-2026)..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value)}
          className="input-field w-auto min-w-[150px]"
        >
          <option value="">All Payments</option>
          <option value="CASH">CASH</option>
          <option value="UPI">UPI</option>
          <option value="CARD">CARD</option>
          <option value="CREDIT">CREDIT</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-muted">Loading bills...</p>
        ) : bills.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
            <FileSpreadsheet className="h-8 w-8 text-muted" />
            <p className="text-sm font-medium text-ink">No invoices found</p>
            <p className="text-xs text-muted">Create a bill from POS Billing to see it here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-navy/50 text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Customer / Cashier</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">GST (₹)</th>
                  <th className="px-4 py-3 text-right">Total (₹)</th>
                  {isOwner && <th className="px-4 py-3 text-right">Profit (₹)</th>}
                  <th className="px-4 py-3 text-right">Print / PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bills.map((bill) => (
                  <tr key={bill.id} className="hover:bg-navy/30">
                    <td className="px-4 py-3 font-semibold text-primary">
                      {bill.invoiceNumber}
                      {bill.isDemo && (
                        <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] text-accent">
                          Demo
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {new Date(bill.billedAt).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-ink">{bill.customerName || "Walk-in"}</div>
                      <div className="text-xs text-muted">Cashier: {bill.cashierName || "-"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-navy px-2.5 py-0.5 text-xs font-medium text-ink border border-border">
                        {bill.paymentMethod}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-muted">₹{bill.gstTotal.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-ink">
                      ₹{bill.grandTotal.toFixed(2)}
                    </td>
                    {isOwner && (
                      <td className="px-4 py-3 text-right font-medium text-success">
                        ₹{Number(bill.grossProfit || 0).toFixed(2)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBill(bill)}
                        className="btn-secondary px-3 py-1 text-xs"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Invoice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <InvoicePrintModal
        bill={selectedBill}
        shopSettings={shopSettings}
        onClose={() => setSelectedBill(null)}
      />
    </div>
  );
}
