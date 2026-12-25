import { Store, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function UsersPage() {
  const { user: currentUser, shopSettings, setShopSettings } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "cashier",
  });

  const [shopForm, setShopForm] = useState({
    shopName: shopSettings?.shopName || "",
    gstin: shopSettings?.gstin || "",
    address: shopSettings?.address || "",
    phone: shopSettings?.phone || "",
    invoicePrefix: shopSettings?.invoicePrefix || "INV",
  });

  useEffect(() => {
    if (shopSettings) {
      setShopForm({
        shopName: shopSettings.shopName || "",
        gstin: shopSettings.gstin || "",
        address: shopSettings.address || "",
        phone: shopSettings.phone || "",
        invoicePrefix: shopSettings.invoicePrefix || "INV",
      });
    }
  }, [shopSettings]);

  const loadUsers = useCallback(async () => {
    try {
      const data = await apiRequest("/users");
      setUsers(data.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiRequest("/users", {
        method: "POST",
        body: JSON.stringify(newUser),
      });
      setNewUser({ name: "", email: "", password: "", role: "cashier" });
      setMessage("Staff user created successfully.");
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleStatus = async (targetUser) => {
    setError("");
    setMessage("");
    try {
      await apiRequest(`/users/${targetUser.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !targetUser.isActive }),
      });
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveShop = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await apiRequest("/shop-settings", {
        method: "PUT",
        body: JSON.stringify(shopForm),
      });
      setShopSettings(data.shopSettings);
      setMessage("Shop invoice settings updated.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">Staff &amp; Shop Settings</h2>
        <p className="text-sm text-muted">
          Manage Cashier / Owner access and configure GST invoice header details.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleCreateUser} className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            <h3 className="text-base font-semibold text-ink">Add Staff Account</h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-muted">Full Name</label>
              <input
                required
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                placeholder="Cashier Name"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="input-field"
              >
                <option value="cashier">Cashier (Billing &amp; Stock View)</option>
                <option value="owner">Owner (Full Access)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-muted">Email</label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                placeholder="cashier@shop.in"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                placeholder="Min 6 characters"
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" className="btn-primary">
            Create User
          </button>
        </form>

        <form onSubmit={handleSaveShop} className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            <h3 className="text-base font-semibold text-ink">Shop &amp; GST Invoice Settings</h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-muted">Shop Name</label>
              <input
                required
                value={shopForm.shopName}
                onChange={(e) => setShopForm({ ...shopForm, shopName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">GSTIN (Optional)</label>
              <input
                value={shopForm.gstin}
                onChange={(e) => setShopForm({ ...shopForm, gstin: e.target.value })}
                placeholder="27AABCU9603R1ZM"
                className="input-field uppercase"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-muted">Phone</label>
              <input
                value={shopForm.phone}
                onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Invoice Prefix</label>
              <input
                required
                value={shopForm.invoicePrefix}
                onChange={(e) => setShopForm({ ...shopForm, invoicePrefix: e.target.value })}
                className="input-field uppercase"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted">Shop Address</label>
            <input
              value={shopForm.address}
              onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
              className="input-field"
            />
          </div>

          <button type="submit" className="btn-primary">
            Save Shop Settings
          </button>
        </form>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-border px-5 py-3">
          <h3 className="text-base font-semibold text-ink">Registered Staff</h3>
        </div>
        {loading ? (
          <p className="p-5 text-sm text-muted">Loading users...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-navy/50 text-xs uppercase text-muted">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3 font-medium text-ink">{u.name}</td>
                    <td className="px-5 py-3 text-muted">{u.email}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          u.role === "owner"
                            ? "bg-accent/15 text-accent"
                            : "bg-primary/15 text-primary"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={u.isActive ? "text-success" : "text-danger"}>
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {u.id !== currentUser?.id ? (
                        <button
                          onClick={() => handleToggleStatus(u)}
                          className="btn-secondary px-3 py-1 text-xs"
                        >
                          {u.isActive ? "Disable" : "Enable"}
                        </button>
                      ) : (
                        <span className="text-xs text-muted">Current user</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
