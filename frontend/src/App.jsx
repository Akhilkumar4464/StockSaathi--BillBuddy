import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { BillingPage } from "./pages/BillingPage";
import { BillsHistoryPage } from "./pages/BillsHistoryPage";
import { InventoryPage } from "./pages/InventoryPage";
import { LoginPage } from "./pages/LoginPage";
import { ModulePlaceholderPage } from "./pages/ModulePlaceholderPage";
import { ProductsPage } from "./pages/ProductsPage";
import { UsersPage } from "./pages/UsersPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage initialMode="login" />} />
          <Route path="/register" element={<LoginPage initialMode="register" />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/bills" element={<BillsHistoryPage />} />
              <Route path="/products" element={<ProductsPage />} />

              <Route element={<ProtectedRoute allowedRoles={["owner"]} />}>
                <Route
                  path="/dashboard"
                  element={
                    <ModulePlaceholderPage
                      title="Owner Dashboard & AI Insights"
                      moduleName="Coming in Modules 5–7"
                      description="Revenue, profit, Recharts trends, pandas demand forecast, and Gemini English/Hindi insights."
                    />
                  }
                />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/users" element={<UsersPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
