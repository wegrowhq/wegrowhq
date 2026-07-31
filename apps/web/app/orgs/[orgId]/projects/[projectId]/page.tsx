"use client";

import type {
  CustomFieldDefinition,
  CustomFieldType,
  OrganizationMemberView,
  PlanningStatus,
  ProjectComponentView,
  ProjectDetail,
  ProjectEpicView,
  ProjectMemberRole,
  ProjectMemberView,
  ProjectMilestoneView,
  ProjectReleaseView,
  ProjectStatus,
  ProjectStructureView,
  ReleaseStatus,
  WorkflowStatus,
  WorkflowStatusCategory,
} from "@wegrowhq/types";
import {
  CUSTOM_FIELD_TYPES,
  DEFAULT_PROJECT_WORKFLOW,
  WORKFLOW_STATUS_CATEGORIES,
  normalizeProjectSettings,
} from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, use, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";

type ProjectBundle = {
  project: ProjectDetail;
  structure: ProjectStructureView;
  members: ProjectMemberView[];
  orgMembers: OrganizationMemberView[];
};

const cache = new Map<string, Promise<ProjectBundle>>();

const STATUSES: ProjectStatus[] = ["ACTIVE", "ON_HOLD", "ARCHIVED"];
const PLANNING_STATUSES: PlanningStatus[] = [
  "PLANNED",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
];
const RELEASE_STATUSES: ReleaseStatus[] = ["PLANNED", "RELEASED", "CANCELLED"];
const MEMBER_ROLES: ProjectMemberRole[] = [
  "ADMIN",
  "PROJECT_MANAGER",
  "DEVELOPER",
  "QA_ENGINEER",
  "VIEWER",
];

function newLocalId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function slugifyKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}

function loadBundle(
  orgId: string,
  projectId: string,
  accessToken: string,
): Promise<ProjectBundle> {
  const key = `${orgId}:${projectId}:${accessToken}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const promise = Promise.all([
    apiRequest<ProjectDetail>(`/orgs/${orgId}/projects/${projectId}`, {
      accessToken,
      orgId,
    }),
    apiRequest<ProjectStructureView>(
      `/orgs/${orgId}/projects/${projectId}/structure`,
      { accessToken, orgId },
    ),
    apiRequest<ProjectMemberView[]>(
      `/orgs/${orgId}/projects/${projectId}/members`,
      { accessToken, orgId },
    ),
    apiRequest<OrganizationMemberView[]>(`/orgs/${orgId}/members`, {
      accessToken,
    }),
  ]).then(([project, structure, members, orgMembers]) => ({
    project: {
      ...project,
      settings: normalizeProjectSettings(project.settings),
    },
    structure,
    members,
    orgMembers,
  }));

  cache.set(key, promise);
  return promise;
}

export default function ProjectDetailPage() {
  const params = useParams<{ orgId: string; projectId: string }>();
  const { accessToken } = useRequireAuth();

  if (!accessToken || !params.orgId || !params.projectId) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-6 py-16">
          <p className="text-sm text-ink-muted">Loading project…</p>
        </main>
      }
    >
      <ProjectDetailView
        key={params.projectId}
        orgId={params.orgId}
        projectId={params.projectId}
        accessToken={accessToken}
      />
    </Suspense>
  );
}

function ProjectDetailView({
  orgId,
  projectId,
  accessToken,
}: {
  orgId: string;
  projectId: string;
  accessToken: string;
}) {
  const initial = use(loadBundle(orgId, projectId, accessToken));
  const [project, setProject] = useState(initial.project);
  const [structure, setStructure] = useState(initial.structure);
  const [members, setMembers] = useState(initial.members);
  const [orgMembers] = useState(initial.orgMembers);
  const [name, setName] = useState(initial.project.name);
  const [slug, setSlug] = useState(initial.project.slug);
  const [description, setDescription] = useState(
    initial.project.description ?? "",
  );
  const [status, setStatus] = useState<ProjectStatus>(initial.project.status);
  const [workflowStatuses, setWorkflowStatuses] = useState<WorkflowStatus[]>(
    initial.project.settings.workflow?.statuses ??
      DEFAULT_PROJECT_WORKFLOW.statuses,
  );
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>(
    initial.project.settings.customFields ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [epicName, setEpicName] = useState("");
  const [milestoneName, setMilestoneName] = useState("");
  const [milestoneDue, setMilestoneDue] = useState("");
  const [releaseName, setReleaseName] = useState("");
  const [releaseVersion, setReleaseVersion] = useState("");
  const [componentName, setComponentName] = useState("");
  const [memberUserId, setMemberUserId] = useState("");
  const [memberRole, setMemberRole] =
    useState<ProjectMemberRole>("DEVELOPER");

  async function refreshStructure() {
    cache.delete(`${orgId}:${projectId}:${accessToken}`);
    const next = await loadBundle(orgId, projectId, accessToken);
    setProject(next.project);
    setStructure(next.structure);
    setMembers(next.members);
    setWorkflowStatuses(
      next.project.settings.workflow?.statuses ??
        DEFAULT_PROJECT_WORKFLOW.statuses,
    );
    setCustomFields(next.project.settings.customFields ?? []);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const updated = await apiRequest<ProjectDetail>(
        `/orgs/${orgId}/projects/${projectId}`,
        {
          method: "PATCH",
          accessToken,
          orgId,
          body: {
            name: name.trim(),
            slug: slug.trim(),
            description: description.trim() ? description.trim() : null,
            status,
          },
        },
      );
      cache.delete(`${orgId}:${projectId}:${accessToken}`);
      setProject({
        ...updated,
        settings: normalizeProjectSettings(updated.settings),
      });
      setMessage("Project updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setSavingSettings(true);
    setError(null);
    setMessage(null);

    try {
      const updated = await apiRequest<ProjectDetail>(
        `/orgs/${orgId}/projects/${projectId}`,
        {
          method: "PATCH",
          accessToken,
          orgId,
          body: {
            settings: {
              workflow: {
                statuses: workflowStatuses.map((item, index) => ({
                  ...item,
                  sortOrder: index,
                })),
              },
              customFields,
            },
          },
        },
      );
      cache.delete(`${orgId}:${projectId}:${accessToken}`);
      const settings = normalizeProjectSettings(updated.settings);
      setProject({ ...updated, settings });
      setWorkflowStatuses(
        settings.workflow?.statuses ?? DEFAULT_PROJECT_WORKFLOW.statuses,
      );
      setCustomFields(settings.customFields ?? []);
      setMessage("Workflow and custom fields saved.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save project settings",
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function addItem(
    path: string,
    body: Record<string, unknown>,
    clear: () => void,
  ) {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/orgs/${orgId}/projects/${projectId}/${path}`, {
        method: "POST",
        accessToken,
        orgId,
        body,
      });
      clear();
      setMessage("Added.");
      await refreshStructure();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add item");
    }
  }

  async function removeItem(path: string) {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/orgs/${orgId}/projects/${projectId}/${path}`, {
        method: "DELETE",
        accessToken,
        orgId,
      });
      setMessage("Removed.");
      await refreshStructure();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove item");
    }
  }

  async function updateStatus(
    path: string,
    body: Record<string, unknown>,
  ) {
    setError(null);
    try {
      await apiRequest(`/orgs/${orgId}/projects/${projectId}/${path}`, {
        method: "PATCH",
        accessToken,
        orgId,
        body,
      });
      await refreshStructure();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update item");
    }
  }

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
          <Link
            href={`/orgs/${orgId}/projects`}
            className="text-sm font-medium text-accent"
          >
            All projects
          </Link>
          <Link
            href={`/orgs/${orgId}/projects/${projectId}/issues`}
            className="text-sm font-medium text-accent"
          >
            Issues
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-8 shadow-sm backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
            {project.workspaceName}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
            <span className="mr-2 rounded bg-accent-soft px-1.5 py-0.5 font-mono text-sm text-accent">
              {project.key}
            </span>
            {project.name}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Slug <span className="font-mono text-ink">{project.slug}</span> ·{" "}
            {project.status.replace("_", " ")}
            {project.settings.templateId
              ? ` · template ${project.settings.templateId}`
              : ""}
          </p>

          <div className="mt-6">
            <Link href={`/orgs/${orgId}/projects/${projectId}/issues`}>
              <Button type="button">View issues</Button>
            </Link>
          </div>

          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSave}>
            <Input
              label="Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
            />
            <Input
              label="Slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              required
              minLength={2}
            />
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Description</span>
              <textarea
                className="min-h-24 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={4000}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Status</span>
              <select
                className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ProjectStatus)
                }
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {value.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            {message ? <p className="text-sm text-accent">{message}</p> : null}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </form>

          <form
            className="mt-10 border-t border-[var(--border)] pt-8"
            onSubmit={handleSaveSettings}
          >
            <h2 className="text-sm font-semibold text-ink">Workflow</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Statuses issues will move through on boards (Phase 5).
            </p>
            <ul className="mt-4 space-y-2">
              {workflowStatuses.map((item, index) => (
                <li
                  key={item.id}
                  className="grid gap-2 rounded-lg border border-[var(--border)] bg-white p-3 sm:grid-cols-[1fr_1fr_auto_auto]"
                >
                  <Input
                    label="Name"
                    value={item.name}
                    onChange={(event) => {
                      const nameValue = event.target.value;
                      setWorkflowStatuses((current) =>
                        current.map((row, rowIndex) =>
                          rowIndex === index
                            ? { ...row, name: nameValue }
                            : row,
                        ),
                      );
                    }}
                    required
                  />
                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-medium text-ink">Category</span>
                    <select
                      className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                      value={item.category}
                      onChange={(event) => {
                        const category = event.target
                          .value as WorkflowStatusCategory;
                        setWorkflowStatuses((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index ? { ...row, category } : row,
                          ),
                        );
                      }}
                    >
                      {WORKFLOW_STATUS_CATEGORIES.map((value) => (
                        <option key={value} value={value}>
                          {value.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Input
                    label="Color"
                    value={item.color ?? ""}
                    onChange={(event) => {
                      const color = event.target.value;
                      setWorkflowStatuses((current) =>
                        current.map((row, rowIndex) =>
                          rowIndex === index
                            ? { ...row, color: color || undefined }
                            : row,
                        ),
                      );
                    }}
                    placeholder="#22c55e"
                  />
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={workflowStatuses.length <= 1}
                      onClick={() =>
                        setWorkflowStatuses((current) =>
                          current.filter((_, rowIndex) => rowIndex !== index),
                        )
                      }
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="secondary"
              className="mt-3"
              onClick={() =>
                setWorkflowStatuses((current) => [
                  ...current,
                  {
                    id: newLocalId("status"),
                    name: "New status",
                    category: "TODO",
                    sortOrder: current.length,
                  },
                ])
              }
            >
              Add status
            </Button>

            <h2 className="mt-8 text-sm font-semibold text-ink">
              Custom fields
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Extra metadata fields for issues in this project.
            </p>
            <ul className="mt-4 space-y-2">
              {customFields.map((field, index) => (
                <li
                  key={field.id}
                  className="grid gap-2 rounded-lg border border-[var(--border)] bg-white p-3"
                >
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      label="Name"
                      value={field.name}
                      onChange={(event) => {
                        const nameValue = event.target.value;
                        setCustomFields((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index
                              ? {
                                  ...row,
                                  name: nameValue,
                                  key: row.key || slugifyKey(nameValue),
                                }
                              : row,
                          ),
                        );
                      }}
                      required
                    />
                    <Input
                      label="Key"
                      value={field.key}
                      onChange={(event) => {
                        const key = slugifyKey(event.target.value);
                        setCustomFields((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index ? { ...row, key } : row,
                          ),
                        );
                      }}
                      required
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-medium text-ink">Type</span>
                      <select
                        className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                        value={field.type}
                        onChange={(event) => {
                          const type = event.target.value as CustomFieldType;
                          setCustomFields((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index
                                ? {
                                    ...row,
                                    type,
                                    options:
                                      type === "SELECT"
                                        ? row.options?.length
                                          ? row.options
                                          : ["Option 1"]
                                        : undefined,
                                  }
                                : row,
                            ),
                          );
                        }}
                      >
                        {CUSTOM_FIELD_TYPES.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-end gap-2 pb-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={field.required === true}
                        onChange={(event) => {
                          const required = event.target.checked;
                          setCustomFields((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, required } : row,
                            ),
                          );
                        }}
                      />
                      Required
                    </label>
                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                          setCustomFields((current) =>
                            current.filter(
                              (_, rowIndex) => rowIndex !== index,
                            ),
                          )
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                  {field.type === "SELECT" ? (
                    <CommaSeparatedOptionsInput
                      options={field.options ?? []}
                      onCommit={(options) => {
                        setCustomFields((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index ? { ...row, options } : row,
                          ),
                        );
                      }}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
            {customFields.length === 0 ? (
              <p className="mt-3 text-xs text-ink-muted">
                No custom fields yet.
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setCustomFields((current) => [
                    ...current,
                    {
                      id: newLocalId("field"),
                      key: `field_${current.length + 1}`,
                      name: "New field",
                      type: "TEXT",
                    },
                  ])
                }
              >
                Add field
              </Button>
              <Button type="submit" disabled={savingSettings}>
                {savingSettings ? "Saving…" : "Save workflow & fields"}
              </Button>
            </div>
          </form>

          <StructureSection
            title="Epics"
            empty="No epics yet."
            items={structure.epics}
            renderItem={(item: ProjectEpicView) => (
              <>
                <div>
                  <p className="font-medium text-ink">{item.name}</p>
                  <select
                    className="mt-1 rounded border border-[var(--border)] bg-white px-2 py-1 text-xs"
                    value={item.status}
                    onChange={(event) =>
                      void updateStatus(`epics/${item.id}`, {
                        status: event.target.value,
                      })
                    }
                  >
                    {PLANNING_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void removeItem(`epics/${item.id}`)}
                >
                  Remove
                </Button>
              </>
            )}
            form={
              <form
                className="flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  void addItem("epics", { name: epicName.trim() }, () =>
                    setEpicName(""),
                  );
                }}
              >
                <div className="flex-1">
                  <Input
                    label="New epic"
                    value={epicName}
                    onChange={(event) => setEpicName(event.target.value)}
                    required
                    minLength={2}
                  />
                </div>
                <Button type="submit">Add</Button>
              </form>
            }
          />

          <StructureSection
            title="Milestones"
            empty="No milestones yet."
            items={structure.milestones}
            renderItem={(item: ProjectMilestoneView) => (
              <>
                <div>
                  <p className="font-medium text-ink">{item.name}</p>
                  <p className="text-xs text-ink-muted">
                    {item.dueDate
                      ? `Due ${new Date(item.dueDate).toLocaleDateString()}`
                      : "No due date"}{" "}
                    · {item.status.replace("_", " ")}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void removeItem(`milestones/${item.id}`)}
                >
                  Remove
                </Button>
              </>
            )}
            form={
              <form
                className="flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  void addItem(
                    "milestones",
                    {
                      name: milestoneName.trim(),
                      dueDate: milestoneDue
                        ? `${milestoneDue}T00:00:00.000Z`
                        : undefined,
                    },
                    () => {
                      setMilestoneName("");
                      setMilestoneDue("");
                    },
                  );
                }}
              >
                <div className="flex-1">
                  <Input
                    label="New milestone"
                    value={milestoneName}
                    onChange={(event) => setMilestoneName(event.target.value)}
                    required
                    minLength={2}
                  />
                </div>
                <div>
                  <Input
                    label="Due date"
                    type="date"
                    value={milestoneDue}
                    onChange={(event) => setMilestoneDue(event.target.value)}
                  />
                </div>
                <Button type="submit">Add</Button>
              </form>
            }
          />

          <StructureSection
            title="Releases"
            empty="No releases yet."
            items={structure.releases}
            renderItem={(item: ProjectReleaseView) => (
              <>
                <div>
                  <p className="font-medium text-ink">
                    {item.name}
                    {item.version ? (
                      <span className="ml-2 font-mono text-xs text-ink-muted">
                        {item.version}
                      </span>
                    ) : null}
                  </p>
                  <select
                    className="mt-1 rounded border border-[var(--border)] bg-white px-2 py-1 text-xs"
                    value={item.status}
                    onChange={(event) =>
                      void updateStatus(`releases/${item.id}`, {
                        status: event.target.value,
                      })
                    }
                  >
                    {RELEASE_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void removeItem(`releases/${item.id}`)}
                >
                  Remove
                </Button>
              </>
            )}
            form={
              <form
                className="flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  void addItem(
                    "releases",
                    {
                      name: releaseName.trim(),
                      version: releaseVersion.trim() || undefined,
                    },
                    () => {
                      setReleaseName("");
                      setReleaseVersion("");
                    },
                  );
                }}
              >
                <div className="flex-1">
                  <Input
                    label="New release"
                    value={releaseName}
                    onChange={(event) => setReleaseName(event.target.value)}
                    required
                    minLength={2}
                  />
                </div>
                <div>
                  <Input
                    label="Version"
                    value={releaseVersion}
                    onChange={(event) => setReleaseVersion(event.target.value)}
                    placeholder="1.0.0"
                  />
                </div>
                <Button type="submit">Add</Button>
              </form>
            }
          />

          <StructureSection
            title="Components"
            empty="No components yet."
            items={structure.components}
            renderItem={(item: ProjectComponentView) => (
              <>
                <div>
                  <p className="font-medium text-ink">{item.name}</p>
                  {item.description ? (
                    <p className="text-xs text-ink-muted">{item.description}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void removeItem(`components/${item.id}`)}
                >
                  Remove
                </Button>
              </>
            )}
            form={
              <form
                className="flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  void addItem(
                    "components",
                    { name: componentName.trim() },
                    () => setComponentName(""),
                  );
                }}
              >
                <div className="flex-1">
                  <Input
                    label="New component"
                    value={componentName}
                    onChange={(event) => setComponentName(event.target.value)}
                    required
                    minLength={2}
                    placeholder="API, Web, Mobile…"
                  />
                </div>
                <Button type="submit">Add</Button>
              </form>
            }
          />

          <section className="mt-10 border-t border-[var(--border)] pt-8">
            <h2 className="text-sm font-semibold text-ink">
              Project members ({members.length})
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Project roles elevate project/issue permissions beyond the org
              role. Optional permission overrides can grant extra scopes.
            </p>
            <form
              className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                if (!memberUserId) return;
                void addItem(
                  "members",
                  { userId: memberUserId, role: memberRole },
                  () => setMemberUserId(""),
                );
              }}
            >
              <label className="flex flex-1 flex-col gap-1.5 text-sm">
                <span className="font-medium text-ink">Org member</span>
                <select
                  className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                  value={memberUserId}
                  onChange={(event) => setMemberUserId(event.target.value)}
                  required
                >
                  <option value="">Select…</option>
                  {orgMembers
                    .filter(
                      (orgMember) =>
                        !members.some(
                          (member) => member.userId === orgMember.userId,
                        ),
                    )
                    .map((orgMember) => (
                      <option key={orgMember.userId} value={orgMember.userId}>
                        {orgMember.displayName} ({orgMember.email})
                      </option>
                    ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium text-ink">Project role</span>
                <select
                  className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                  value={memberRole}
                  onChange={(event) =>
                    setMemberRole(event.target.value as ProjectMemberRole)
                  }
                >
                  {MEMBER_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit">Add</Button>
            </form>

            {members.length > 0 ? (
              <ul className="mt-4 space-y-2">
                {members.map((member) => (
                  <li
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-ink">
                        {member.displayName}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {member.email}
                        {member.permissionOverrides.length > 0
                          ? ` · +${member.permissionOverrides.length} overrides`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        className="rounded border border-[var(--border)] bg-white px-2 py-1 text-xs"
                        value={member.role}
                        onChange={(event) =>
                          void updateStatus(`members/${member.id}`, {
                            role: event.target.value,
                          })
                        }
                      >
                        {MEMBER_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => void removeItem(`members/${member.id}`)}
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-ink-muted">
                No project-specific members yet. Org owners/admins keep full
                access without an explicit project membership.
              </p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function parseCommaSeparatedOptions(text: string): string[] {
  return text
    .split(",")
    .map((option) => option.trim())
    .filter(Boolean);
}

/** Keeps raw text while typing so commas/spaces aren't stripped each keystroke. */
function CommaSeparatedOptionsInput({
  options,
  onCommit,
}: {
  options: string[];
  onCommit: (options: string[]) => void;
}) {
  const [text, setText] = useState(() => options.join(", "));

  return (
    <Input
      label="Options (comma-separated)"
      value={text}
      placeholder="Low, Medium, High"
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        onCommit(parseCommaSeparatedOptions(next));
      }}
      onBlur={() => {
        const parsed = parseCommaSeparatedOptions(text);
        onCommit(parsed);
        setText(parsed.join(", "));
      }}
    />
  );
}

function StructureSection<T extends { id: string }>({
  title,
  empty,
  items,
  renderItem,
  form,
}: {
  title: string;
  empty: string;
  items: T[];
  renderItem: (item: T) => React.ReactNode;
  form: React.ReactNode;
}) {
  return (
    <section className="mt-10 border-t border-[var(--border)] pt-8">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <div className="mt-4">{form}</div>
      {items.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm"
            >
              {renderItem(item)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-ink-muted">{empty}</p>
      )}
    </section>
  );
}
