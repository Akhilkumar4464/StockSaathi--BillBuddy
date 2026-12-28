import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, getStoredToken, setStoredToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [shopSettings, setShopSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setShopSettings(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest("api/auth/me");
      setUser(data.user);
      setShopSettings(data.shopSettings);
    } catch {
      setStoredToken(null);
      setUser(null);
      setShopSettings(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const data = await apiRequest("api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setShopSettings(data.shopSettings);
    return data.user;
  };

  const setupOwner = async (payload) => {
    const data = await apiRequest("api/auth/setup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setShopSettings(data.shopSettings);
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiRequest("api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setShopSettings(data.shopSettings);
    return data.user;
  };

  const demoLogin = async (role = "owner") => {
    const data = await apiRequest("api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setShopSettings(data.shopSettings);
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setShopSettings(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        shopSettings,
        setShopSettings,
        loading,
        login,
        register,
        demoLogin,
        setupOwner,
        logout,
        refreshMe,
        isOwner: user?.role === "owner",
        isCashier: user?.role === "cashier",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
