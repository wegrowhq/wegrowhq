"use client";

import type {
  CustomFieldDefinition,
  IssueActivityView,
  IssueCommentView,
  IssueDependencyView,
  IssueDetail,
  IssueLabelView,
  IssueLinkSummary,
  IssuePriority,
  IssueSummary,
  IssueType,
  OrganizationMemberView,
  ProjectDetail,
} from "@wegrowhq/types";
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  IssueActivityAction,
  normalizeProjectSettings,
} from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, use, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";
import {
  RichTextEditor,
  RichTextViewer,
  isEmptyDoc,
  type MentionableUser,
} from "@/components/rich-text-editor";

type Bundle = {
  project: ProjectDetail;
  issue: IssueDetail;
  labels: IssueLabelView[];
  orgMembers: OrganizationMemberView[];
  comments: IssueCommentView[];
  activity: IssueActivityView[];
  projectIssues: IssueSummary[];
};

const cache = new Map<string, Promise<Bundle>>();

function loadBundle(
  orgId: string,
  projectId: string,
  issueId: string,
  accessToken: string,
): Promise<Bundle> {
  const key = `${orgId}:${projectId}:${issueId}:${accessToken}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const base = `/orgs/${orgId}/projects/${projectId}/issues/${issueId}`;
  const issuesBase = `/orgs/${orgId}/projects/${projectId}/issues`;

  const promise = Promise.all([
    apiRequest<ProjectDetail>(`/orgs/${orgId}/projects/${projectId}`, {
      accessToken,
      orgId,
    }),
    apiRequest<IssueDetail>(base, { accessToken, orgId }),
    apiRequest<IssueLabelView[]>(
      `/orgs/${orgId}/projects/${projectId}/labels`,
      { accessToken, orgId },
    ),
    apiRequest<OrganizationMemberView[]>(`/orgs/${orgId}/members`, {
      accessToken,
    }),
    apiRequest<IssueCommentView[]>(`${base}/comments`, {
      accessToken,
      orgId,
    }),
    apiRequest<IssueActivityView[]>(`${base}/activity`, {
      accessToken,
      orgId,
    }),
    apiRequest<IssueSummary[]>(`${issuesBase}?rootOnly=true`, {
      accessToken,
      orgId,
    }),
  ]).then(
    ([
      project,
      issue,
      labels,
      orgMembers,
      comments,
      activity,
      projectIssues,
    ]) => ({
      project: {
        ...project,
        settings: normalizeProjectSettings(project.settings),
      },
      issue,
      labels,
      orgMembers,
      comments,
      activity,
      projectIssues,
    }),
  );

  cache.set(key, promise);
  return promise;
}

export default function IssueDetailPage() {
  const params = useParams<{
    orgId: string;
    projectId: string;
    issueId: string;
  }>();
  const { accessToken, user } = useRequireAuth();

  if (!accessToken || !user || !params.orgId || !params.projectId || !params.issueId) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-6 py-16">
          <p className="text-sm text-ink-muted">Loading issue…</p>
        </main>
      }
    >
      <IssueDetailView
        key={params.issueId}
        orgId={params.orgId}
        projectId={params.projectId}
        issueId={params.issueId}
        accessToken={accessToken}
        currentUserId={user.id}
      />
    </Suspense>
  );
}

function IssueDetailView({
  orgId,
  projectId,
  issueId,
  accessToken,
  currentUserId,
}: {
  orgId: string;
  projectId: string;
  issueId: string;
  accessToken: string;
  currentUserId: string;
}) {
  const router = useRouter();
  const initial = use(loadBundle(orgId, projectId, issueId, accessToken));
  const workflow = initial.project.settings.workflow?.statuses ?? [];
  const customFieldDefs = initial.project.settings.customFields ?? [];
  const issueBase = `/orgs/${orgId}/projects/${projectId}/issues/${issueId}`;

  const [issue, setIssue] = useState(initial.issue);
  const [comments, setComments] = useState(initial.comments);
  const [activity, setActivity] = useState(initial.activity);
  const [commentBody, setCommentBody] = useState("");
  const [commentMentions, setCommentMentions] = useState<string[]>([]);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState("");
  const [editingCommentMentions, setEditingCommentMentions] = useState<
    string[]
  >([]);
  const mentionUsers: MentionableUser[] = initial.orgMembers.map((member) => ({
    id: member.userId,
    label: member.displayName,
  }));
  const [title, setTitle] = useState(initial.issue.title);
  const [description, setDescription] = useState(
    initial.issue.description ?? "",
  );
  const [type, setType] = useState<IssueType>(initial.issue.type);
  const [statusId, setStatusId] = useState(initial.issue.statusId);
  const [priority, setPriority] = useState<IssuePriority>(
    initial.issue.priority,
  );
  const [assigneeId, setAssigneeId] = useState(
    initial.issue.assignee?.id ?? "",
  );
  const [estimateHours, setEstimateHours] = useState(
    initial.issue.estimateHours?.toString() ?? "",
  );
  const [storyPoints, setStoryPoints] = useState(
    initial.issue.storyPoints?.toString() ?? "",
  );
  const [labelIds, setLabelIds] = useState(
    initial.issue.labels.map((label) => label.id),
  );
  const [customFields, setCustomFields] = useState<Record<string, string>>(
    () => {
      const next: Record<string, string> = {};
      for (const [key, value] of Object.entries(initial.issue.customFields)) {
        next[key] = String(value);
      }
      return next;
    },
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [commentSaving, setCommentSaving] = useState(false);
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [subtaskSaving, setSubtaskSaving] = useState(false);
  const [blockerIssueId, setBlockerIssueId] = useState("");
  const [depSaving, setDepSaving] = useState(false);

  const issuesBase = `/orgs/${orgId}/projects/${projectId}/issues`;
  const blockerOptions = initial.projectIssues.filter(
    (candidate) =>
      candidate.id !== issueId &&
      !issue.blockedBy.some((dep) => dep.blocker.id === candidate.id) &&
      !issue.blocking.some((dep) => dep.blocked.id === candidate.id),
  );

  async function refreshIssue() {
    const next = await apiRequest<IssueDetail>(issueBase, {
      accessToken,
      orgId,
    });
    setIssue(next);
  }

  async function refreshFeed() {
    const [nextComments, nextActivity] = await Promise.all([
      apiRequest<IssueCommentView[]>(`${issueBase}/comments`, {
        accessToken,
        orgId,
      }),
      apiRequest<IssueActivityView[]>(`${issueBase}/activity`, {
        accessToken,
        orgId,
      }),
    ]);
    setComments(nextComments);
    setActivity(nextActivity);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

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

      const updated = await apiRequest<IssueDetail>(
        `/orgs/${orgId}/projects/${projectId}/issues/${issueId}`,
        {
          method: "PATCH",
          accessToken,
          orgId,
          body: {
            title: title.trim(),
            description: description && !isEmptyDoc(description) ? description : null,
            type,
            statusId,
            priority,
            assigneeId: assigneeId || null,
            estimateHours: estimateHours ? Number(estimateHours) : null,
            storyPoints: storyPoints ? Number(storyPoints) : null,
            labelIds,
            customFields: customPayload,
          },
        },
      );
      cache.delete(`${orgId}:${projectId}:${issueId}:${accessToken}`);
      setIssue(updated);
      setMessage("Issue updated.");
      await refreshFeed();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save issue");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddComment(event: React.FormEvent) {
    event.preventDefault();
    setCommentSaving(true);
    setError(null);
    try {
      await apiRequest(`${issueBase}/comments`, {
        method: "POST",
        accessToken,
        orgId,
        body: {
          body: commentBody,
          mentionedUserIds: commentMentions,
        },
      });
      setCommentBody("");
      setCommentMentions([]);
      cache.delete(`${orgId}:${projectId}:${issueId}:${accessToken}`);
      await refreshFeed();
      setMessage("Comment added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add comment");
    } finally {
      setCommentSaving(false);
    }
  }

  async function handleSaveComment(commentId: string) {
    setCommentSaving(true);
    setError(null);
    try {
      await apiRequest(`${issueBase}/comments/${commentId}`, {
        method: "PATCH",
        accessToken,
        orgId,
        body: {
          body: editingCommentBody,
          mentionedUserIds: editingCommentMentions,
        },
      });
      setEditingCommentId(null);
      cache.delete(`${orgId}:${projectId}:${issueId}:${accessToken}`);
      await refreshFeed();
      setMessage("Comment updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update comment");
    } finally {
      setCommentSaving(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!window.confirm("Delete this comment?")) return;
    setError(null);
    try {
      await apiRequest(`${issueBase}/comments/${commentId}`, {
        method: "DELETE",
        accessToken,
        orgId,
      });
      cache.delete(`${orgId}:${projectId}:${issueId}:${accessToken}`);
      await refreshFeed();
      setMessage("Comment deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete comment");
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${issue.key}? This cannot be undone.`)) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await apiRequest(
        `/orgs/${orgId}/projects/${projectId}/issues/${issueId}`,
        { method: "DELETE", accessToken, orgId },
      );
      router.push(`/orgs/${orgId}/projects/${projectId}/issues`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete issue");
      setDeleting(false);
    }
  }

  async function handleAddSubtask(event: React.FormEvent) {
    event.preventDefault();
    const title = subtaskTitle.trim();
    if (!title) return;
    setSubtaskSaving(true);
    setError(null);
    try {
      await apiRequest<IssueDetail>(issuesBase, {
        method: "POST",
        accessToken,
        orgId,
        body: { title, parentIssueId: issueId },
      });
      setSubtaskTitle("");
      cache.delete(`${orgId}:${projectId}:${issueId}:${accessToken}`);
      await refreshIssue();
      await refreshFeed();
      setMessage("Subtask created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create subtask");
    } finally {
      setSubtaskSaving(false);
    }
  }

  async function handleAddBlocker(event: React.FormEvent) {
    event.preventDefault();
    if (!blockerIssueId) return;
    setDepSaving(true);
    setError(null);
    try {
      await apiRequest<IssueDependencyView>(`${issueBase}/dependencies`, {
        method: "POST",
        accessToken,
        orgId,
        body: { blockerIssueId },
      });
      setBlockerIssueId("");
      cache.delete(`${orgId}:${projectId}:${issueId}:${accessToken}`);
      await refreshIssue();
      await refreshFeed();
      setMessage("Blocker added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add blocker");
    } finally {
      setDepSaving(false);
    }
  }

  async function handleRemoveDependency(dependencyId: string) {
    setDepSaving(true);
    setError(null);
    try {
      await apiRequest(`${issueBase}/dependencies/${dependencyId}`, {
        method: "DELETE",
        accessToken,
        orgId,
      });
      cache.delete(`${orgId}:${projectId}:${issueId}:${accessToken}`);
      await refreshIssue();
      await refreshFeed();
      setMessage("Dependency removed.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not remove dependency",
      );
    } finally {
      setDepSaving(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 ink-bg moss-glow" />

      <div className="relative mx-auto max-w-3xl px-6 py-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/orgs/${orgId}/projects/${projectId}/issues`}
            className="text-sm font-medium text-accent"
          >
            ← Issues
          </Link>
          <Button
            type="button"
            variant="secondary"
            disabled={deleting}
            onClick={() => void handleDelete()}
          >
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-8 shadow-sm backdrop-blur">
          <p className="font-mono text-sm text-accent">{issue.key}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
            {issue.title}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Reported by {issue.reporter?.displayName ?? "Unknown"}
          </p>
          {issue.parent ? (
            <p className="mt-2 text-sm text-ink-muted">
              Subtask of{" "}
              <Link
                href={`/orgs/${orgId}/projects/${projectId}/issues/${issue.parent.id}`}
                className="font-medium text-accent"
              >
                {issue.parent.key}
              </Link>
              {" · "}
              {issue.parent.title}
            </p>
          ) : null}

          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSave}>
            <Input
              label="Title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-ink">Description</span>
              <RichTextEditor
                value={description}
                mentionUsers={mentionUsers}
                placeholder="Describe the issue… Use @ to mention someone"
                onChange={(html) => setDescription(html)}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium text-ink">Type</span>
                <select
                  className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                  value={type}
                  onChange={(event) =>
                    setType(event.target.value as IssueType)
                  }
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
                  {initial.orgMembers.map((member) => (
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

            {initial.labels.length > 0 ? (
              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-medium text-ink">Labels</legend>
                <div className="flex flex-wrap gap-2">
                  {initial.labels.map((label) => {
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

            {customFieldDefs.map((field) => (
              <DetailCustomField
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

            {message ? <p className="text-sm text-accent">{message}</p> : null}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </form>

          {!issue.parent ? (
            <section className="mt-10 border-t border-[var(--border)] pt-8">
              <h2 className="text-sm font-semibold text-ink">Subtasks</h2>
              {issue.subtasks.length === 0 ? (
                <p className="mt-3 text-xs text-ink-muted">No subtasks yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--border)]">
                  {issue.subtasks.map((subtask) => (
                    <IssueLinkRow
                      key={subtask.id}
                      orgId={orgId}
                      projectId={projectId}
                      issue={subtask}
                    />
                  ))}
                </ul>
              )}
              <form
                className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={handleAddSubtask}
              >
                <Input
                  label="New subtask"
                  value={subtaskTitle}
                  onChange={(event) => setSubtaskTitle(event.target.value)}
                  placeholder="Title"
                  required
                />
                <Button type="submit" disabled={subtaskSaving}>
                  {subtaskSaving ? "Adding…" : "Add"}
                </Button>
              </form>
            </section>
          ) : null}

          <section className="mt-10 border-t border-[var(--border)] pt-8">
            <h2 className="text-sm font-semibold text-ink">Blocked by</h2>
            {issue.blockedBy.length === 0 ? (
              <p className="mt-3 text-xs text-ink-muted">
                No blockers. This issue can proceed freely.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {issue.blockedBy.map((dep) => (
                  <li
                    key={dep.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <IssueLinkInline
                      orgId={orgId}
                      projectId={projectId}
                      issue={dep.blocker}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={depSaving}
                      onClick={() => void handleRemoveDependency(dep.id)}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end"
              onSubmit={handleAddBlocker}
            >
              <label className="flex flex-1 flex-col gap-1.5 text-sm">
                <span className="font-medium text-ink">Add blocker</span>
                <select
                  className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                  value={blockerIssueId}
                  onChange={(event) => setBlockerIssueId(event.target.value)}
                  required
                >
                  <option value="">Select issue…</option>
                  {blockerOptions.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.key} — {candidate.title}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" disabled={depSaving || !blockerIssueId}>
                {depSaving ? "Adding…" : "Add"}
              </Button>
            </form>

            {issue.blocking.length > 0 ? (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-ink">Blocking</h3>
                <ul className="mt-3 space-y-2">
                  {issue.blocking.map((dep) => (
                    <li
                      key={dep.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <IssueLinkInline
                        orgId={orgId}
                        projectId={projectId}
                        issue={dep.blocked}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={depSaving}
                        onClick={() => void handleRemoveDependency(dep.id)}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="mt-10 border-t border-[var(--border)] pt-8">
            <h2 className="text-sm font-semibold text-ink">Comments</h2>
            <form className="mt-4 flex flex-col gap-2" onSubmit={handleAddComment}>
              <RichTextEditor
                label="Add a comment"
                value={commentBody}
                mentionUsers={mentionUsers}
                placeholder="Write a comment… Use @ to mention someone"
                onChange={(html, mentionedUserIds) => {
                  setCommentBody(html);
                  setCommentMentions(mentionedUserIds);
                }}
              />
              <Button
                type="submit"
                disabled={commentSaving || isEmptyDoc(commentBody)}
              >
                {commentSaving ? "Posting…" : "Post comment"}
              </Button>
            </form>

            {comments.length === 0 ? (
              <p className="mt-4 text-xs text-ink-muted">No comments yet.</p>
            ) : (
              <ul className="mt-6 space-y-4">
                {comments.map((comment) => {
                  const isAuthor = comment.author.id === currentUserId;
                  const isEditing = editingCommentId === comment.id;
                  return (
                    <li
                      key={comment.id}
                      className="rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-medium text-ink">
                          {comment.author.displayName}
                        </p>
                        <p className="text-xs text-ink-subtle">
                          {new Date(comment.createdAt).toLocaleString()}
                          {comment.updatedAt !== comment.createdAt
                            ? " · edited"
                            : ""}
                        </p>
                      </div>
                      {isEditing ? (
                        <div className="mt-2 flex flex-col gap-2">
                          <RichTextEditor
                            value={editingCommentBody}
                            mentionUsers={mentionUsers}
                            onChange={(html, mentionedUserIds) => {
                              setEditingCommentBody(html);
                              setEditingCommentMentions(mentionedUserIds);
                            }}
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              disabled={
                                commentSaving || isEmptyDoc(editingCommentBody)
                              }
                              onClick={() => void handleSaveComment(comment.id)}
                            >
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => setEditingCommentId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2">
                          <RichTextViewer html={comment.body} />
                        </div>
                      )}
                      {isAuthor && !isEditing ? (
                        <div className="mt-2 flex gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              setEditingCommentId(comment.id);
                              setEditingCommentBody(comment.body);
                              setEditingCommentMentions(
                                comment.mentionedUserIds ?? [],
                              );
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void handleDeleteComment(comment.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="mt-10 border-t border-[var(--border)] pt-8">
            <h2 className="text-sm font-semibold text-ink">Activity</h2>
            {activity.length === 0 ? (
              <p className="mt-3 text-xs text-ink-muted">No activity yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {activity.map((item) => (
                  <li
                    key={item.id}
                    className="text-sm text-ink-muted"
                  >
                    <span className="font-medium text-ink">
                      {item.actor?.displayName ?? "System"}
                    </span>{" "}
                    {formatActivity(item)}
                    <span className="ml-2 text-xs text-ink-subtle">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function formatActivity(item: IssueActivityView): string {
  switch (item.action) {
    case IssueActivityAction.CREATED:
      return "created this issue";
    case IssueActivityAction.UPDATED: {
      const fields = Array.isArray(item.metadata.fields)
        ? (item.metadata.fields as string[]).join(", ")
        : "fields";
      return `updated ${fields}`;
    }
    case IssueActivityAction.COMMENT_CREATED:
      return "added a comment";
    case IssueActivityAction.COMMENT_UPDATED:
      return "edited a comment";
    case IssueActivityAction.COMMENT_DELETED:
      return "deleted a comment";
    case IssueActivityAction.DEPENDENCY_ADDED: {
      const key =
        typeof item.metadata.blockerKey === "string"
          ? item.metadata.blockerKey
          : "an issue";
      return `marked this as blocked by ${key}`;
    }
    case IssueActivityAction.DEPENDENCY_REMOVED: {
      const key =
        typeof item.metadata.blockerKey === "string"
          ? item.metadata.blockerKey
          : "an issue";
      return `removed blocker ${key}`;
    }
    default:
      return item.action;
  }
}

function IssueLinkRow({
  orgId,
  projectId,
  issue,
}: {
  orgId: string;
  projectId: string;
  issue: IssueLinkSummary;
}) {
  return (
    <li className="py-3">
      <Link
        href={`/orgs/${orgId}/projects/${projectId}/issues/${issue.id}`}
        className="block hover:opacity-90"
      >
        <span className="font-mono text-xs text-accent">{issue.key}</span>
        <span className="ml-2 text-sm font-medium text-ink">{issue.title}</span>
      </Link>
    </li>
  );
}

function IssueLinkInline({
  orgId,
  projectId,
  issue,
}: {
  orgId: string;
  projectId: string;
  issue: IssueLinkSummary;
}) {
  return (
    <Link
      href={`/orgs/${orgId}/projects/${projectId}/issues/${issue.id}`}
      className="font-medium text-accent hover:opacity-90"
    >
      <span className="font-mono text-xs">{issue.key}</span>
      <span className="ml-2 text-ink">{issue.title}</span>
    </Link>
  );
}

function DetailCustomField({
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
