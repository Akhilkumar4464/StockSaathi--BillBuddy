import {
  Boxes,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Package,
  ReceiptIndianRupee,
  Settings,
  Sparkles,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/dashboard", label: "Dashboard & AI", icon: LayoutDashboard, roles: ["owner"], ai: true },
  { to: "/billing", label: "POS Billing", icon: ReceiptIndianRupee, roles: ["owner", "cashier"] },
  { to: "/bills", label: "Bills History", icon: FileSpreadsheet, roles: ["owner", "cashier"] },
  { to: "/products", label: "Products & Stock", icon: Package, roles: ["owner", "cashier"] },
  { to: "/inventory", label: "Inventory & Alerts", icon: Boxes, roles: ["owner"] },
  { to: "/users", label: "Staff & Shop", icon: Settings, roles: ["owner"] },
];

export function Layout() {
  const { user, shopSettings, logout } = useAuth();
  const visibleItems = navItems.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="flex min-h-screen bg-navy text-ink">
      <aside className="no-print flex w-64 shrink-0 flex-col border-r border-border bg-surface">
        <div className="border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary font-bold">
              SS
            </span>
            <div>
              <h1 className="text-base font-bold tracking-tight text-ink">StockSaathi</h1>
              <p className="text-xs text-muted truncate max-w-[165px]">
                {shopSettings?.shopName || "Smart Billing"}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-primary/15 text-primary border border-primary/30"
                      : "text-muted hover:bg-navy/60 hover:text-ink"
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.ai && <Sparkles className="h-3.5 w-3.5 text-accent" />}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <div className="mb-3 rounded-lg border border-border bg-navy/60 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink truncate">{user?.name}</p>
              {user?.isDemo && (
                <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-accent">
                  Demo
                </span>
              )}
            </div>
            <p className="text-xs text-muted capitalize">{user?.role} account</p>
          </div>
          <button onClick={logout} className="btn-secondary w-full">
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
