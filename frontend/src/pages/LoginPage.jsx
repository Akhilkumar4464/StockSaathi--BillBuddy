import { ShieldCheck, Sparkles, Store, UserCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function LoginPage({ initialMode = "login" }) {
  const { user, login, register, demoLogin, setupOwner } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [demoInfo, setDemoInfo] = useState({ enabled: false, credentials: null });
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "cashier",
    shopName: "StockSaathi Kirana & General Store",
    gstin: "",
    address: "",
    phone: "",
  });

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    apiRequest("/auth/setup-status")
      .then((res) => {
        if (!active) return;
        setNeedsSetup(Boolean(res.needsOwnerSetup));
        setDemoInfo({
          enabled: Boolean(res.demoLoginEnabled),
          credentials: res.demoCredentials || null,
        });
      })
      .catch(() => {
        if (active) setNeedsSetup(false);
      })
      .finally(() => {
        if (active) setCheckingSetup(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (user) {
    return <Navigate to={user.role === "owner" ? "/dashboard" : "/billing"} replace />;
  }

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupOwner({
          name: form.name,
          email: form.email,
          password: form.password,
          shopName: form.shopName,
          gstin: form.gstin,
          address: form.address,
          phone: form.phone,
        });
      } else if (mode === "register") {
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
        });
      } else {
        await login(form.email, form.password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role) => {
    setError("");
    setDemoLoadingRole(role);
    try {
      await demoLogin(role);
    } catch (err) {
      setError(err.message);
    } finally {
      setDemoLoadingRole("");
    }
  };

  const isRegisterView = !needsSetup && mode === "register";

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy px-4 py-10">
      <div className="card w-full max-w-md p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-ink">StockSaathi</h1>
            <p className="text-xs text-muted">
              {needsSetup
                ? "First-time setup: create your Owner & Shop profile"
                : isRegisterView
                ? "Register a new Owner or Cashier account"
                : "Smart Inventory & GST Billing System"}
            </p>
          </div>
        </div>

        {!needsSetup && !checkingSetup && (
          <div className="mb-5 grid grid-cols-2 rounded-lg border border-border bg-navy p-1">
            <Link
              to="/login"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`rounded-md py-2 text-center text-sm font-medium transition ${
                mode === "login"
                  ? "bg-primary text-navy font-semibold"
                  : "text-muted hover:text-ink"
              }`}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`rounded-md py-2 text-center text-sm font-medium transition ${
                mode === "register"
                  ? "bg-primary text-navy font-semibold"
                  : "text-muted hover:text-ink"
              }`}
            >
              Register
            </Link>
          </div>
        )}

        {checkingSetup ? (
          <p className="py-8 text-center text-sm text-muted">Checking store status...</p>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
                  {error}
                </div>
              )}

              {needsSetup && (
                <div className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  No users found yet. Register the initial Shop Owner account or use a demo account below.
                </div>
              )}

              {(needsSetup || isRegisterView) && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Full Name</label>
                  <input
                    name="name"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g., Ramesh Gupta"
                    className="input-field"
                  />
                </div>
              )}

              {isRegisterView && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Account Role</label>
                  <select
                    name="role"
                    value={form.role}
                    onChange={handleChange}
                    className="input-field"
                  >
                    <option value="cashier">Cashier (Billing &amp; Stock View)</option>
                    <option value="owner">Owner (Full Access)</option>
                  </select>
                </div>
              )}

              {needsSetup && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Shop Name</label>
                    <input
                      name="shopName"
                      required
                      value={form.shopName}
                      onChange={handleChange}
                      className="input-field"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted">
                        GSTIN (Optional)
                      </label>
                      <input
                        name="gstin"
                        value={form.gstin}
                        onChange={handleChange}
                        placeholder="27AABCU9603R1ZM"
                        className="input-field uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted">
                        Phone (Optional)
                      </label>
                      <input
                        name="phone"
                        value={form.phone}
                        onChange={handleChange}
                        placeholder="9876543210"
                        className="input-field"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Email</label>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="owner@shop.in"
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted">Password</label>
                <input
                  name="password"
                  type="password"
                  autoComplete={isRegisterView || needsSetup ? "new-password" : "current-password"}
                  required
                  minLength={6}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="input-field"
                />
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting
                  ? "Please wait..."
                  : needsSetup
                  ? "Create Owner Account & Enter"
                  : isRegisterView
                  ? `Register as ${form.role === "owner" ? "Owner" : "Cashier"}`
                  : "Sign In"}
              </button>
            </form>

            {demoInfo.enabled && (
              <div className="mt-6 border-t border-border pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
                    <Sparkles className="h-3.5 w-3.5" />
                    Demo Accounts
                  </span>
                  <span className="text-[11px] text-muted">1-click sandbox login</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={Boolean(demoLoadingRole)}
                    onClick={() => handleDemoLogin("owner")}
                    className="btn-secondary flex-col items-start gap-0.5 px-3 py-2 text-left"
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <UserCheck className="h-3.5 w-3.5 text-accent" />
                      {demoLoadingRole === "owner" ? "Signing in..." : "Demo Owner"}
                    </span>
                    <span className="text-[10px] text-muted">Full access</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(demoLoadingRole)}
                    onClick={() => handleDemoLogin("cashier")}
                    className="btn-secondary flex-col items-start gap-0.5 px-3 py-2 text-left"
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <UserCheck className="h-3.5 w-3.5 text-primary" />
                      {demoLoadingRole === "cashier" ? "Signing in..." : "Demo Cashier"}
                    </span>
                    <span className="text-[10px] text-muted">Billing &amp; stock</span>
                  </button>
                </div>

                {demoInfo.credentials && (
                  <div className="mt-2.5 rounded-lg border border-border bg-navy/60 px-3 py-2 text-[11px] text-muted">
                    <div>
                      Owner: <span className="text-ink">{demoInfo.credentials.owner.email}</span> /{" "}
                      <span className="text-ink">{demoInfo.credentials.owner.password}</span>
                    </div>
                    <div>
                      Cashier: <span className="text-ink">{demoInfo.credentials.cashier.email}</span> /{" "}
                      <span className="text-ink">{demoInfo.credentials.cashier.password}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
