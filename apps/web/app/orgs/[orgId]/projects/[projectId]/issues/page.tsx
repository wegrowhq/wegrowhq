"use client";

import type {
  IssueLabelView,
  IssueSummary,
  ProjectDetail,
  ProjectWorkflowConfig,
} from "@wegrowhq/types";
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  normalizeProjectSettings,
} from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, use, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";

type Bundle = {
  project: ProjectDetail;
  issues: IssueSummary[];
  labels: IssueLabelView[];
};

const cache = new Map<string, Promise<Bundle>>();

function loadBundle(
  orgId: string,
  projectId: string,
  accessToken: string,
): Promise<Bundle> {
  const key = `${orgId}:${projectId}:${accessToken}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const promise = Promise.all([
    apiRequest<ProjectDetail>(`/orgs/${orgId}/projects/${projectId}`, {
      accessToken,
      orgId,
    }),
    apiRequest<IssueSummary[]>(`/orgs/${orgId}/projects/${projectId}/issues`, {
      accessToken,
      orgId,
    }),
    apiRequest<IssueLabelView[]>(
      `/orgs/${orgId}/projects/${projectId}/labels`,
      { accessToken, orgId },
    ),
  ]).then(([project, issues, labels]) => ({
    project: {
      ...project,
      settings: normalizeProjectSettings(project.settings),
    },
    issues,
    labels,
  }));

  cache.set(key, promise);
  return promise;
}

export default function IssuesListPage() {
  const params = useParams<{ orgId: string; projectId: string }>();
  const { accessToken } = useRequireAuth();

  if (!accessToken || !params.orgId || !params.projectId) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-6 py-16">
          <p className="text-sm text-ink-muted">Loading issues…</p>
        </main>
      }
    >
      <IssuesList
        key={params.projectId}
        orgId={params.orgId}
        projectId={params.projectId}
        accessToken={accessToken}
      />
    </Suspense>
  );
}

function IssuesList({
  orgId,
  projectId,
  accessToken,
}: {
  orgId: string;
  projectId: string;
  accessToken: string;
}) {
  const initial = use(loadBundle(orgId, projectId, accessToken));
  const [issues, setIssues] = useState(initial.issues);
  const [labels, setLabels] = useState(initial.labels);
  const [q, setQ] = useState("");
  const [statusId, setStatusId] = useState("");
  const [type, setType] = useState("");
  const [priority, setPriority] = useState("");
  const [labelName, setLabelName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const workflow: ProjectWorkflowConfig =
    initial.project.settings.workflow ?? { statuses: [] };

  const statusName = useMemo(() => {
    const map = new Map(
      workflow.statuses.map((status) => [status.id, status.name]),
    );
    return (id: string) => map.get(id) ?? id;
  }, [workflow.statuses]);

  async function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusId) params.set("statusId", statusId);
      if (type) params.set("type", type);
      if (priority) params.set("priority", priority);
      const qs = params.toString();
      const next = await apiRequest<IssueSummary[]>(
        `/orgs/${orgId}/projects/${projectId}/issues${qs ? `?${qs}` : ""}`,
        { accessToken, orgId },
      );
      cache.delete(`${orgId}:${projectId}:${accessToken}`);
      setIssues(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load issues");
    } finally {
      setLoading(false);
    }
  }

  async function addLabel(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const label = await apiRequest<IssueLabelView>(
        `/orgs/${orgId}/projects/${projectId}/labels`,
        {
          method: "POST",
          accessToken,
          orgId,
          body: { name: labelName.trim() },
        },
      );
      setLabelName("");
      setLabels((current) =>
        [...current, label].sort((a, b) => a.name.localeCompare(b.name)),
      );
      cache.delete(`${orgId}:${projectId}:${accessToken}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create label");
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 ink-bg moss-glow" />

      <div className="relative mx-auto max-w-3xl px-6 py-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/orgs/${orgId}/projects/${projectId}`}
            className="text-sm font-medium text-accent"
          >
            ← {initial.project.name}
          </Link>
          <Link href={`/orgs/${orgId}/projects/${projectId}/issues/new`}>
            <Button type="button">New issue</Button>
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-8 shadow-sm backdrop-blur">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Issues
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {initial.project.key} · {issues.length} shown
          </p>

          <form
            className="mt-6 grid gap-3 sm:grid-cols-2"
            onSubmit={applyFilters}
          >
            <Input
              label="Search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Full-text search"
            />
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Status</span>
              <select
                className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                value={statusId}
                onChange={(event) => setStatusId(event.target.value)}
              >
                <option value="">Any</option>
                {workflow.statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Type</span>
              <select
                className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                value={type}
                onChange={(event) => setType(event.target.value)}
              >
                <option value="">Any</option>
                {ISSUE_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Priority</span>
              <select
                className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                <option value="">Any</option>
                {ISSUE_PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={loading}>
                {loading ? "Filtering…" : "Apply filters"}
              </Button>
            </div>
          </form>

          <section className="mt-8 border-t border-[var(--border)] pt-6">
            <h2 className="text-sm font-semibold text-ink">Labels</h2>
            <form
              className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
              onSubmit={addLabel}
            >
              <Input
                label="New label"
                value={labelName}
                onChange={(event) => setLabelName(event.target.value)}
                required
                maxLength={40}
              />
              <Button type="submit">Add</Button>
            </form>
            {labels.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {labels.map((label) => (
                  <li
                    key={label.id}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1 text-xs"
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-ink-muted">No labels yet.</p>
            )}
          </section>

          {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

          {issues.length === 0 ? (
            <p className="mt-8 text-sm text-ink-muted">
              No issues yet.{" "}
              <Link
                href={`/orgs/${orgId}/projects/${projectId}/issues/new`}
                className="font-semibold text-accent"
              >
                Create the first one
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-8 divide-y divide-[var(--border)]">
              {issues.map((issue) => (
                <li key={issue.id} className="py-4">
                  <Link
                    href={`/orgs/${orgId}/projects/${projectId}/issues/${issue.id}`}
                    className="block hover:opacity-90"
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-xs text-accent">
                        {issue.key}
                      </span>
                      <span className="text-xs uppercase text-ink-subtle">
                        {issue.type}
                      </span>
                      <span className="text-xs text-ink-muted">
                        {statusName(issue.statusId)}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-ink">{issue.title}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {issue.priority.replace("_", " ")}
                      {issue.assignee
                        ? ` · ${issue.assignee.displayName}`
                        : " · Unassigned"}
                      {issue.parentIssueId ? " · Subtask" : ""}
                    </p>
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
