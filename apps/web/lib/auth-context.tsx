"use client";

import type { AuthTokensResponse, UserProfile } from "@wegrowhq/types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiRequest } from "./api";

export interface AuthContextValue {
  user: UserProfile | null;
  accessToken: string | null;
  loading: boolean;
  setSession: (session: AuthTokensResponse | null) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const setSession = useCallback((session: AuthTokensResponse | null) => {
    setUser(session?.user ?? null);
    setAccessToken(session?.accessToken ?? null);
  }, []);

  const refreshSession = useCallback(async () => {
    const session = await apiRequest<AuthTokensResponse | null>("/auth/refresh", {
      method: "POST",
    });

    if (!session?.accessToken) {
      setSession(null);
      return;
    }

    setSession(session);
  }, [setSession]);

  const logout = useCallback(async () => {
    await apiRequest("/auth/logout", { method: "POST" });
    setSession(null);
  }, [setSession]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const session = await apiRequest<AuthTokensResponse | null>(
          "/auth/refresh",
          { method: "POST" },
        );

        if (cancelled) return;

        if (session?.accessToken) {
          setUser(session.user);
          setAccessToken(session.accessToken);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      loading,
      setSession,
      refreshSession,
      logout,
    }),
    [user, accessToken, loading, setSession, refreshSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
