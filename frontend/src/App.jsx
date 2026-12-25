import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { LoginPage } from "./pages/LoginPage";
import { ModulePlaceholderPage } from "./pages/ModulePlaceholderPage";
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
              <Route
                path="/billing"
                element={
                  <ModulePlaceholderPage
                    title="POS Billing"
                    moduleName="Coming in Module 3"
                    description="Cart, discounts, Indian GST (CGST+SGST), atomic stock deduction, and printable/PDF invoice."
                  />
                }
              />
              <Route
                path="/bills"
                element={
                  <ModulePlaceholderPage
                    title="Bills History"
                    moduleName="Coming in Module 3"
                    description="Search past invoices and reprint or download GST PDFs."
                  />
                }
              />
              <Route
                path="/products"
                element={
                  <ModulePlaceholderPage
                    title="Products & Stock"
                    moduleName="Coming in Module 2"
                    description="Product catalog with SKU search, category filters, pricing, GST slabs, and stock levels."
                  />
                }
              />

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
                <Route
                  path="/inventory"
                  element={
                    <ModulePlaceholderPage
                      title="Inventory & Low-Stock Alerts"
                      moduleName="Coming in Module 4"
                      description="Stock-in entries, manual stock adjustments, movement logs, and reorder alerts."
                    />
                  }
                />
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
