"use client";

import type { OrganizationSummary } from "@wegrowhq/types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiRequest } from "./api";
import { useAuth } from "./auth-context";

const STORAGE_KEY = "wegrowhq.activeOrgId";

interface OrgContextValue {
  organizations: OrganizationSummary[];
  activeOrg: OrganizationSummary | null;
  loading: boolean;
  setActiveOrgId: (orgId: string | null) => void;
  refreshOrganizations: () => Promise<void>;
}

const OrgContext = createContext<OrgContextValue | null>(null);

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const { user, accessToken, loading: authLoading } = useAuth();
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const setActiveOrgId = useCallback((orgId: string | null) => {
    setActiveOrgIdState(orgId);
    if (typeof window !== "undefined") {
      if (orgId) {
        window.localStorage.setItem(STORAGE_KEY, orgId);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  const refreshOrganizations = useCallback(async () => {
    if (!accessToken) {
      setOrganizations([]);
      setActiveOrgId(null);
      return;
    }

    const orgs = await apiRequest<OrganizationSummary[]>("/orgs", {
      accessToken,
    });
    setOrganizations(orgs);

    const stored =
      typeof window !== "undefined"
        ? window.localStorage.getItem(STORAGE_KEY)
        : null;
    const stillValid = orgs.some((org) => org.id === stored);
    const nextId = stillValid ? stored : (orgs[0]?.id ?? null);
    setActiveOrgId(nextId);
  }, [accessToken, setActiveOrgId]);

  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        if (!user || !accessToken) {
          setOrganizations([]);
          setActiveOrgId(null);
          return;
        }
        await refreshOrganizations();
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, accessToken, refreshOrganizations, setActiveOrgId]);

  const activeOrg = useMemo(
    () => organizations.find((org) => org.id === activeOrgId) ?? null,
    [organizations, activeOrgId],
  );

  const value = useMemo(
    () => ({
      organizations,
      activeOrg,
      loading: authLoading || loading,
      setActiveOrgId,
      refreshOrganizations,
    }),
    [
      organizations,
      activeOrg,
      authLoading,
      loading,
      setActiveOrgId,
      refreshOrganizations,
    ],
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}

export function useOrg() {
  const context = useContext(OrgContext);
  if (!context) {
    throw new Error("useOrg must be used within OrgProvider");
  }
  return context;
}
