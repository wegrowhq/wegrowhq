"use client";

import Link from "next/link";
import { useOrg } from "@/lib/org-context";

export function OrgSwitcher() {
  const { organizations, activeOrg, setActiveOrgId, loading } = useOrg();

  if (loading) {
    return (
      <p className="text-sm text-ink-muted">Loading organizations…</p>
    );
  }

  if (organizations.length === 0) {
    return (
      <Link href="/orgs/new" className="text-sm font-semibold text-accent">
        Create your first organization
      </Link>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="org-switcher" className="text-sm text-ink-muted">
        Organization
      </label>
      <select
        id="org-switcher"
        value={activeOrg?.id ?? ""}
        onChange={(event) => setActiveOrgId(event.target.value || null)}
        className="rounded-lg border border-[var(--border)] bg-white px-3 py-1.5 text-sm font-medium text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
      >
        {organizations.map((org) => (
          <option key={org.id} value={org.id}>
            {org.name}
          </option>
        ))}
      </select>
      <Link
        href="/orgs/new"
        className="text-sm font-medium text-accent hover:text-accent-hover"
      >
        New
      </Link>
      {activeOrg ? (
        <>
          <Link
            href={`/orgs/${activeOrg.id}/projects`}
            className="text-sm font-medium text-accent hover:text-accent-hover"
          >
            Projects
          </Link>
          <Link
            href={`/orgs/${activeOrg.id}`}
            className="text-sm font-medium text-ink-muted hover:text-ink"
          >
            Settings
          </Link>
        </>
      ) : null}
    </div>
  );
}
