"use client";

import type {
  CustomFieldDefinition,
  IssueDetail,
  IssueLabelView,
  IssuePriority,
  IssueType,
  OrganizationMemberView,
  ProjectDetail,
} from "@wegrowhq/types";
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  normalizeProjectSettings,
} from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, use, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import {
  RichTextEditor,
  type MentionableUser,
} from "@/components/rich-text-editor";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";

type Bundle = {
  project: ProjectDetail;
  labels: IssueLabelView[];
  orgMembers: OrganizationMemberView[];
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
    apiRequest<IssueLabelView[]>(
      `/orgs/${orgId}/projects/${projectId}/labels`,
      { accessToken, orgId },
    ),
    apiRequest<OrganizationMemberView[]>(`/orgs/${orgId}/members`, {
      accessToken,
    }),
  ]).then(([project, labels, orgMembers]) => ({
    project: {
      ...project,
      settings: normalizeProjectSettings(project.settings),
    },
    labels,
    orgMembers,
  }));

  cache.set(key, promise);
  return promise;
}

export default function NewIssuePage() {
  const params = useParams<{ orgId: string; projectId: string }>();
  const { accessToken } = useRequireAuth();

  if (!accessToken || !params.orgId || !params.projectId) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <AuthShell
          title="New issue"
          subtitle="Loading…"
          footer={<span className="text-ink-muted">Loading…</span>}
        >
          <p className="text-sm text-ink-muted">Loading…</p>
        </AuthShell>
      }
    >
      <NewIssueForm
        orgId={params.orgId}
        projectId={params.projectId}
        accessToken={accessToken}
      />
    </Suspense>
  );
}

function NewIssueForm({
  orgId,
  projectId,
  accessToken,
}: {
  orgId: string;
  projectId: string;
  accessToken: string;
}) {
  const router = useRouter();
  const { project, labels, orgMembers } = use(
    loadBundle(orgId, projectId, accessToken),
  );
  const workflow = project.settings.workflow?.statuses ?? [];
  const customFieldDefs = project.settings.customFields ?? [];
  const defaultStatus =
    workflow.find((status) => status.category === "TODO")?.id ??
    workflow[0]?.id ??
    "";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const mentionUsers: MentionableUser[] = orgMembers.map((member) => ({
    id: member.userId,
    label: member.displayName,
  }));
  const [type, setType] = useState<IssueType>("TASK");
  const [statusId, setStatusId] = useState(defaultStatus);
  const [priority, setPriority] = useState<IssuePriority>("MEDIUM");
  const [assigneeId, setAssigneeId] = useState("");
  const [estimateHours, setEstimateHours] = useState("");
  const [storyPoints, setStoryPoints] = useState("");
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<Record<string, string>>(
    {},
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const customPayload: Record<string, unknown> = {};
      for (const field of customFieldDefs) {
        const value = customFields[field.key];
        if (value !== undefined && value !== "") {
          customPayload[field.key] =
            field.type === "NUMBER"
              ? Number(value)
              : field.type === "CHECKBOX"
                ? value === "true"
                : value;
        }
      }

      const issue = await apiRequest<IssueDetail>(
        `/orgs/${orgId}/projects/${projectId}/issues`,
        {
          method: "POST",
          accessToken,
          orgId,
          body: {
            title: title.trim(),
            description: description || undefined,
            type,
            statusId: statusId || undefined,
            priority,
            assigneeId: assigneeId || null,
            estimateHours: estimateHours ? Number(estimateHours) : null,
            storyPoints: storyPoints ? Number(storyPoints) : null,
            labelIds,
            customFields: customPayload,
          },
        },
      );
      router.push(`/orgs/${orgId}/projects/${projectId}/issues/${issue.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create issue");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="New issue"
      subtitle={`${project.key} · ${project.name}`}
      footer={
        <Link
          href={`/orgs/${orgId}/projects/${projectId}/issues`}
          className="font-semibold text-accent"
        >
          Back to issues
        </Link>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <Input
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={300}
        />
        <RichTextEditor
          label="Description"
          value={description}
          mentionUsers={mentionUsers}
          placeholder="Describe the issue… Use @ to mention someone"
          onChange={(html) => {
            setDescription(html);
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-ink">Type</span>
            <select
              className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
              value={type}
              onChange={(event) => setType(event.target.value as IssueType)}
            >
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
              onChange={(event) =>
                setPriority(event.target.value as IssuePriority)
              }
            >
              {ISSUE_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-ink">Status</span>
            <select
              className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
              value={statusId}
              onChange={(event) => setStatusId(event.target.value)}
            >
              {workflow.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-ink">Assignee</span>
            <select
              className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
            >
              <option value="">Unassigned</option>
              {orgMembers.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.displayName}
                </option>
              ))}
            </select>
          </label>
          <Input
            label="Estimate (hours)"
            type="number"
            min={0}
            step="0.5"
            value={estimateHours}
            onChange={(event) => setEstimateHours(event.target.value)}
          />
          <Input
            label="Story points"
            type="number"
            min={0}
            step="0.5"
            value={storyPoints}
            onChange={(event) => setStoryPoints(event.target.value)}
          />
        </div>

        {labels.length > 0 ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-ink">Labels</legend>
            <div className="flex flex-wrap gap-2">
              {labels.map((label) => {
                const checked = labelIds.includes(label.id);
                return (
                  <label
                    key={label.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setLabelIds((current) =>
                          checked
                            ? current.filter((id) => id !== label.id)
                            : [...current, label.id],
                        )
                      }
                    />
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        {customFieldDefs.length > 0 ? (
          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-medium text-ink">
              Custom fields
            </legend>
            {customFieldDefs.map((field) => (
              <CustomFieldInput
                key={field.id}
                field={field}
                value={customFields[field.key] ?? ""}
                onChange={(value) =>
                  setCustomFields((current) => ({
                    ...current,
                    [field.key]: value,
                  }))
                }
              />
            ))}
          </fieldset>
        ) : null}

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating…" : "Create issue"}
        </Button>
      </form>
    </AuthShell>
  );
}

function CustomFieldInput({
  field,
  value,
  onChange,
}: {
  field: CustomFieldDefinition;
  value: string;
  onChange: (value: string) => void;
}) {
  if (field.type === "SELECT") {
    return (
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-ink">{field.name}</span>
        <select
          className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">—</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === "CHECKBOX") {
    return (
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={value === "true"}
          onChange={(event) =>
            onChange(event.target.checked ? "true" : "false")
          }
        />
        {field.name}
      </label>
    );
  }

  return (
    <Input
      label={field.name}
      type={
        field.type === "NUMBER"
          ? "number"
          : field.type === "DATE"
            ? "date"
            : "text"
      }
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
