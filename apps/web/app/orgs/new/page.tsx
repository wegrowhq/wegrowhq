"use client";

import type { OrganizationDetail } from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";
import { useOrg } from "@/lib/org-context";

function suggestSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export default function NewOrganizationPage() {
  const router = useRouter();
  const { accessToken } = useRequireAuth();
  const { refreshOrganizations, setActiveOrgId } = useOrg();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const previewSlug = useMemo(
    () => (slugTouched ? slug : suggestSlug(name)),
    [name, slug, slugTouched],
  );

  if (!accessToken) {
    return null;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const org = await apiRequest<OrganizationDetail>("/orgs", {
        method: "POST",
        accessToken,
        body: {
          name: name.trim(),
          slug: previewSlug || undefined,
        },
      });
      await refreshOrganizations();
      setActiveOrgId(org.id);
      router.push(`/orgs/${org.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create organization",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create organization"
      subtitle="Organizations are your company or team space. You’ll get a default workspace to start."
      footer={
        <Link href="/" className="font-semibold text-accent">
          Back home
        </Link>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <Input
          label="Organization name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Acme Inc."
          required
          minLength={2}
        />
        <Input
          label="Slug"
          value={previewSlug}
          onChange={(event) => {
            setSlugTouched(true);
            setSlug(event.target.value.toLowerCase());
          }}
          placeholder="acme-inc"
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          minLength={2}
          required
        />
        <p className="text-xs text-ink-muted">
          Used in URLs and API paths. Lowercase letters, numbers, and hyphens.
        </p>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Creating…" : "Create organization"}
        </Button>
      </form>
    </AuthShell>
  );
}
