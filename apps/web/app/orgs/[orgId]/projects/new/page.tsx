"use client";

import type { ProjectDetail, ProjectTemplateView } from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, use, useMemo, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";

function suggestSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function suggestKey(name: string): string {
  const words = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "";
  if (words.length === 1) {
    return (words[0] ?? "").replace(/[^A-Z0-9]/g, "").slice(0, 10);
  }
  return words
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 10);
}

const templatesCache = new Map<string, Promise<ProjectTemplateView[]>>();

function loadTemplates(
  orgId: string,
  accessToken: string,
): Promise<ProjectTemplateView[]> {
  const key = `${orgId}:${accessToken}`;
  const existing = templatesCache.get(key);
  if (existing) return existing;

  const promise = apiRequest<ProjectTemplateView[]>(
    `/orgs/${orgId}/projects/templates`,
    { accessToken, orgId },
  );
  templatesCache.set(key, promise);
  return promise;
}

export default function NewProjectPage() {
  const params = useParams<{ orgId: string }>();
  const { accessToken } = useRequireAuth();

  if (!accessToken || !params.orgId) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <AuthShell
          title="Create project"
          subtitle="Loading templates…"
          footer={
            <Link
              href={`/orgs/${params.orgId}/projects`}
              className="font-semibold text-accent"
            >
              Back to projects
            </Link>
          }
        >
          <p className="text-sm text-ink-muted">Loading…</p>
        </AuthShell>
      }
    >
      <NewProjectForm orgId={params.orgId} accessToken={accessToken} />
    </Suspense>
  );
}

function NewProjectForm({
  orgId,
  accessToken,
}: {
  orgId: string;
  accessToken: string;
}) {
  const router = useRouter();
  const templates = use(loadTemplates(orgId, accessToken));
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [templateId, setTemplateId] = useState(
    templates[0]?.id ?? "blank",
  );
  const [keyTouched, setKeyTouched] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const previewKey = useMemo(
    () => (keyTouched ? key : suggestKey(name)),
    [key, keyTouched, name],
  );
  const previewSlug = useMemo(
    () => (slugTouched ? slug : suggestSlug(name)),
    [name, slug, slugTouched],
  );

  const selectedTemplate = templates.find(
    (template) => template.id === templateId,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const project = await apiRequest<ProjectDetail>(
        `/orgs/${orgId}/projects`,
        {
          method: "POST",
          accessToken,
          orgId,
          body: {
            name: name.trim(),
            key: previewKey || undefined,
            slug: previewSlug || undefined,
            description: description.trim() || undefined,
            templateId:
              !templateId || templateId === "blank" ? undefined : templateId,
          },
        },
      );
      router.push(`/orgs/${orgId}/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create project");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create project"
      subtitle="Projects hold issues, boards, and releases for a product or team."
      footer={
        <Link
          href={`/orgs/${orgId}/projects`}
          className="font-semibold text-accent"
        >
          Back to projects
        </Link>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-ink">Template</legend>
          <div className="grid gap-2">
            {templates.map((template) => (
              <label
                key={template.id}
                className={`cursor-pointer rounded-lg border px-3 py-3 text-sm ${
                  templateId === template.id
                    ? "border-accent bg-accent-soft"
                    : "border-[var(--border)] bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="template"
                  value={template.id}
                  checked={templateId === template.id}
                  onChange={() => setTemplateId(template.id)}
                  className="sr-only"
                />
                <span className="font-medium text-ink">{template.name}</span>
                <span className="mt-1 block text-xs text-ink-muted">
                  {template.description}
                </span>
                <span className="mt-1 block text-xs text-ink-subtle">
                  {template.epicCount} epics · {template.milestoneCount}{" "}
                  milestones · {template.componentCount} components
                  {template.releaseCount > 0
                    ? ` · ${template.releaseCount} releases`
                    : ""}
                </span>
              </label>
            ))}
          </div>
          {selectedTemplate && selectedTemplate.id !== "blank" ? (
            <p className="text-xs text-ink-muted">
              Creating with “{selectedTemplate.name}” will seed the project
              structure automatically.
            </p>
          ) : null}
        </fieldset>

        <Input
          label="Project name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={2}
          placeholder="Acme App"
        />
        <Input
          label="Key"
          value={previewKey}
          onChange={(event) => {
            setKeyTouched(true);
            setKey(
              event.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, "")
                .slice(0, 10),
            );
          }}
          required
          minLength={2}
          maxLength={10}
          placeholder="AA"
        />
        <Input
          label="Slug"
          value={previewSlug}
          onChange={(event) => {
            setSlugTouched(true);
            setSlug(event.target.value);
          }}
          required
          minLength={2}
          placeholder="acme-app"
        />
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-ink">Description</span>
          <textarea
            className="min-h-24 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={4000}
            placeholder="What this project is for"
          />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating…" : "Create project"}
        </Button>
      </form>
    </AuthShell>
  );
}
