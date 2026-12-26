import React, { createContext, useEffect, useState } from "react";
import { jwtDecode } from "jwt-decode";

type Role = "Admin" | "User";
type Claims = { exp?: number; role?: string; "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"?: string };
type Session = { token: string; role: Role | null; expiresAt: number };

function readSession(token: string | null): Session | null {
  if (!token) return null;
  try {
    const claims = jwtDecode<Claims>(token);
    const expiresAt = (claims.exp ?? 0) * 1000;
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
    const claim = claims.role ?? claims["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
    return { token, expiresAt, role: claim === "Admin" || claim === "User" ? claim : null };
  } catch { return null; }
}

interface AuthContextType {
  isAuthenticated: boolean;
  role: Role | null;
  login: (token: string) => void;
  logout: () => void;
}

// Decoded claims are UI hints only; the API must validate signatures and enforce authorization.
// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readSession(localStorage.getItem("token")));

  useEffect(() => {
    if (!session) {
      localStorage.removeItem("token");
      return;
    }
    const timer = window.setTimeout(() => {
      localStorage.removeItem("token");
      setSession(null);
    }, Math.min(2_147_483_647, Math.max(0, session.expiresAt - Date.now())));
    return () => window.clearTimeout(timer);
  }, [session]);

  const login = (token: string) => {
    const next = readSession(token);
    if (!next) throw new Error("Invalid or expired token");
    localStorage.setItem("token", token);
    setSession(next);
  };

  const logout = () => {
    localStorage.removeItem("token");
    setSession(null);
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated: Boolean(session), role: session?.role ?? null, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
