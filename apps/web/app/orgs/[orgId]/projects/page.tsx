"use client";

import type { ProjectSummary } from "@wegrowhq/types";
import { Button } from "@wegrowhq/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, use, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useOrg } from "@/lib/org-context";
import { useRequireAuth } from "@/lib/use-require-auth";

const cache = new Map<string, Promise<ProjectSummary[]>>();

function loadProjects(
  orgId: string,
  accessToken: string,
): Promise<ProjectSummary[]> {
  const key = `${orgId}:${accessToken}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const promise = apiRequest<ProjectSummary[]>(`/orgs/${orgId}/projects`, {
    accessToken,
    orgId,
  });
  cache.set(key, promise);
  return promise;
}

export default function ProjectsPage() {
  const params = useParams<{ orgId: string }>();
  const { accessToken } = useRequireAuth();
  const { activeOrg } = useOrg();

  if (!accessToken || !params.orgId) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-6 py-16">
          <p className="text-sm text-ink-muted">Loading projects…</p>
        </main>
      }
    >
      <ProjectsList
        key={params.orgId}
        orgId={params.orgId}
        accessToken={accessToken}
        orgName={activeOrg?.name}
      />
    </Suspense>
  );
}

function ProjectsList({
  orgId,
  accessToken,
  orgName,
}: {
  orgId: string;
  accessToken: string;
  orgName?: string;
}) {
  const projects = use(loadProjects(orgId, accessToken));
  const [filter, setFilter] = useState<"all" | "ACTIVE" | "ARCHIVED">("all");

  const visible = projects.filter((project) => {
    if (filter === "all") return project.status !== "ARCHIVED";
    return project.status === filter;
  });

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 ink-bg moss-glow" />

      <div className="relative mx-auto max-w-3xl px-6 py-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="text-sm font-semibold uppercase tracking-[0.2em] text-accent"
          >
            WeGrowHQ
          </Link>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link href={`/orgs/${orgId}`} className="font-medium text-ink-muted">
              Org settings
            </Link>
            <Link
              href={`/orgs/${orgId}/projects/new`}
              className="font-medium text-accent"
            >
              New project
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-8 shadow-sm backdrop-blur">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Projects
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {orgName ? (
              <>
                In <span className="font-medium text-ink">{orgName}</span>
              </>
            ) : (
              "Organization projects"
            )}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {(
              [
                ["active", "Active"],
                ["ARCHIVED", "Archived"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  setFilter(value === "active" ? "all" : "ARCHIVED")
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  (value === "active" && filter === "all") ||
                  (value === "ARCHIVED" && filter === "ARCHIVED")
                    ? "bg-accent-soft text-accent"
                    : "bg-bg-muted text-ink-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-[var(--border)] px-6 py-10 text-center">
              <p className="text-sm text-ink-muted">No projects yet.</p>
              <Link href={`/orgs/${orgId}/projects/new`} className="mt-4 inline-block">
                <Button>Create project</Button>
              </Link>
            </div>
          ) : (
            <ul className="mt-6 space-y-2">
              {visible.map((project) => (
                <li key={project.id}>
                  <Link
                    href={`/orgs/${orgId}/projects/${project.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-3 transition hover:border-accent/40"
                  >
                    <div>
                      <p className="font-medium text-ink">
                        <span className="mr-2 rounded bg-accent-soft px-1.5 py-0.5 font-mono text-xs text-accent">
                          {project.key}
                        </span>
                        {project.name}
                      </p>
                      {project.description ? (
                        <p className="mt-1 line-clamp-1 text-xs text-ink-muted">
                          {project.description}
                        </p>
                      ) : null}
                    </div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                      {project.status.replace("_", " ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
