"use client";

import type {
  AuditEventView,
  CreateOrganizationApiKeyResponse,
  CreateOrganizationInviteResponse,
  ListAuditEventsResponse,
  OrganizationApiKeyView,
  OrganizationDetail,
  OrganizationInviteView,
  OrganizationMemberView,
  Role,
} from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, use, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useRequireAuth } from "@/lib/use-require-auth";
import { useOrg } from "@/lib/org-context";

type OrgBundle = {
  org: OrganizationDetail;
  members: OrganizationMemberView[];
  invites: OrganizationInviteView[];
  apiKeys: OrganizationApiKeyView[];
  auditEvents: AuditEventView[];
};

const INVITE_ROLES: Exclude<Role, "OWNER">[] = [
  "ADMIN",
  "PROJECT_MANAGER",
  "DEVELOPER",
  "QA_ENGINEER",
  "VIEWER",
];

const ACTION_LABELS: Record<string, string> = {
  "org.created": "Organization created",
  "org.updated": "Organization updated",
  "org.invite.created": "Invite sent",
  "org.invite.accepted": "Invite accepted",
  "org.invite.revoked": "Invite revoked",
  "org.api_key.created": "API key created",
  "org.api_key.revoked": "API key revoked",
  "project.created": "Project created",
  "project.updated": "Project updated",
};

const cache = new Map<string, Promise<OrgBundle>>();

function canManageOrg(role: Role): boolean {
  return role === "OWNER" || role === "ADMIN";
}

function loadOrgBundle(
  orgId: string,
  accessToken: string,
): Promise<OrgBundle> {
  const key = `${orgId}:${accessToken}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const [org, members] = await Promise.all([
      apiRequest<OrganizationDetail>(`/orgs/${orgId}`, { accessToken }),
      apiRequest<OrganizationMemberView[]>(`/orgs/${orgId}/members`, {
        accessToken,
      }),
    ]);

    let invites: OrganizationInviteView[] = [];
    let apiKeys: OrganizationApiKeyView[] = [];
    let auditEvents: AuditEventView[] = [];
    if (canManageOrg(org.role)) {
      const [inviteList, keyList, audit] = await Promise.all([
        apiRequest<OrganizationInviteView[]>(`/orgs/${orgId}/invites`, {
          accessToken,
          orgId,
        }),
        apiRequest<OrganizationApiKeyView[]>(`/orgs/${orgId}/api-keys`, {
          accessToken,
          orgId,
        }),
        apiRequest<ListAuditEventsResponse>(
          `/orgs/${orgId}/audit-events?limit=20`,
          { accessToken, orgId },
        ),
      ]);
      invites = inviteList;
      apiKeys = keyList;
      auditEvents = audit.events;
    }

    return { org, members, invites, apiKeys, auditEvents };
  })();

  cache.set(key, promise);
  return promise;
}

export default function OrganizationDetailPage() {
  const params = useParams<{ orgId: string }>();
  const { accessToken } = useRequireAuth();

  if (!accessToken || !params.orgId) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-6 py-16">
          <p className="text-sm text-ink-muted">Loading…</p>
        </main>
      }
    >
      <OrganizationDetailView
        key={params.orgId}
        orgId={params.orgId}
        accessToken={accessToken}
      />
    </Suspense>
  );
}

function OrganizationDetailView({
  orgId,
  accessToken,
}: {
  orgId: string;
  accessToken: string;
}) {
  const { refreshOrganizations, setActiveOrgId } = useOrg();
  const bundle = use(loadOrgBundle(orgId, accessToken));
  const [org, setOrg] = useState(bundle.org);
  const [members, setMembers] = useState(bundle.members);
  const [invites, setInvites] = useState(bundle.invites);
  const [apiKeys, setApiKeys] = useState(bundle.apiKeys);
  const [auditEvents, setAuditEvents] = useState(bundle.auditEvents);
  const [name, setName] = useState(bundle.org.name);
  const [logoUrl, setLogoUrl] = useState(bundle.org.logoUrl ?? "");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] =
    useState<Exclude<Role, "OWNER">>("DEVELOPER");
  const [apiKeyName, setApiKeyName] = useState("");
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [devInviteToken, setDevInviteToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [creatingKey, setCreatingKey] = useState(false);

  async function refreshBundle() {
    cache.delete(`${orgId}:${accessToken}`);
    const next = await loadOrgBundle(orgId, accessToken);
    setOrg(next.org);
    setMembers(next.members);
    setInvites(next.invites);
    setApiKeys(next.apiKeys);
    setAuditEvents(next.auditEvents);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const updated = await apiRequest<OrganizationDetail>(`/orgs/${org.id}`, {
        method: "PATCH",
        accessToken,
        orgId: org.id,
        body: {
          name: name.trim(),
          logoUrl: logoUrl.trim() ? logoUrl.trim() : null,
        },
      });
      cache.delete(`${orgId}:${accessToken}`);
      setOrg(updated);
      setActiveOrgId(updated.id);
      await refreshOrganizations();
      setMessage("Organization updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes");
    } finally {
      setSaving(false);
    }
  }

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    setInviting(true);
    setError(null);
    setMessage(null);
    setDevInviteToken(null);

    try {
      const result = await apiRequest<CreateOrganizationInviteResponse>(
        `/orgs/${org.id}/invites`,
        {
          method: "POST",
          accessToken,
          orgId: org.id,
          body: {
            email: inviteEmail.trim(),
            role: inviteRole,
          },
        },
      );
      setInviteEmail("");
      setMessage(`Invitation sent to ${result.invite.email}.`);
      if (result.inviteToken) {
        setDevInviteToken(result.inviteToken);
      }
      await refreshBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send invite");
    } finally {
      setInviting(false);
    }
  }

  async function handleRevoke(inviteId: string) {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/orgs/${org.id}/invites/${inviteId}`, {
        method: "DELETE",
        accessToken,
        orgId: org.id,
      });
      setMessage("Invitation revoked.");
      await refreshBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke invite");
    }
  }

  async function handleCreateApiKey(event: React.FormEvent) {
    event.preventDefault();
    setCreatingKey(true);
    setError(null);
    setMessage(null);
    setCreatedSecret(null);

    try {
      const result = await apiRequest<CreateOrganizationApiKeyResponse>(
        `/orgs/${org.id}/api-keys`,
        {
          method: "POST",
          accessToken,
          orgId: org.id,
          body: { name: apiKeyName.trim() },
        },
      );
      setApiKeyName("");
      setCreatedSecret(result.secret);
      setMessage(`API key “${result.apiKey.name}” created. Copy it now.`);
      await refreshBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create API key");
    } finally {
      setCreatingKey(false);
    }
  }

  async function handleRevokeApiKey(apiKeyId: string) {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/orgs/${org.id}/api-keys/${apiKeyId}`, {
        method: "DELETE",
        accessToken,
        orgId: org.id,
      });
      setMessage("API key revoked.");
      await refreshBundle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke API key");
    }
  }

  const pendingInvites = invites.filter((invite) => invite.status === "pending");
  const activeApiKeys = apiKeys.filter((key) => key.status === "active");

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
          <Link href="/orgs/new" className="text-sm font-medium text-accent">
            New organization
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-8 shadow-sm backdrop-blur">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            {org.name}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Slug <span className="font-mono text-ink">{org.slug}</span> · Your
            role <span className="font-medium text-ink">{org.role}</span>
          </p>

          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSave}>
            <Input
              label="Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
            />
            <Input
              label="Logo URL"
              type="url"
              value={logoUrl}
              onChange={(event) => setLogoUrl(event.target.value)}
              placeholder="https://example.com/logo.png"
            />
            {message ? <p className="text-sm text-accent">{message}</p> : null}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={
                  saving || (org.role !== "OWNER" && org.role !== "ADMIN")
                }
              >
                {saving ? "Saving…" : "Save changes"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setActiveOrgId(org.id)}
              >
                Set as active
              </Button>
            </div>
            {org.role !== "OWNER" && org.role !== "ADMIN" ? (
              <p className="text-xs text-ink-muted">
                Only owners and admins can update organization settings.
              </p>
            ) : null}
          </form>

          <section className="mt-10 border-t border-[var(--border)] pt-8">
            <h2 className="text-sm font-semibold text-ink">Workspaces</h2>
            <ul className="mt-3 space-y-2">
              {org.workspaces.map((workspace) => (
                <li
                  key={workspace.id}
                  className="rounded-lg border border-[var(--border)] bg-bg-muted/50 px-4 py-3 text-sm"
                >
                  <span className="font-medium text-ink">{workspace.name}</span>
                  <span className="ml-2 font-mono text-xs text-ink-muted">
                    {workspace.slug}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-10 border-t border-[var(--border)] pt-8">
            <h2 className="text-sm font-semibold text-ink">
              Members ({members.length})
            </h2>
            <ul className="mt-3 space-y-2">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-ink">{member.displayName}</p>
                    <p className="text-xs text-ink-muted">{member.email}</p>
                  </div>
                  <span className="rounded-md bg-accent-soft px-2 py-1 text-xs font-semibold text-accent">
                    {member.role}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {canManageOrg(org.role) ? (
            <section className="mt-10 border-t border-[var(--border)] pt-8">
              <h2 className="text-sm font-semibold text-ink">Invitations</h2>
              <form
                className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
                onSubmit={handleInvite}
              >
                <div className="flex-1">
                  <Input
                    label="Email"
                    type="email"
                    value={inviteEmail}
                    onChange={(event) => setInviteEmail(event.target.value)}
                    required
                    placeholder="teammate@company.com"
                  />
                </div>
                <label className="flex flex-col gap-1.5 text-sm">
                  <span className="font-medium text-ink">Role</span>
                  <select
                    className="h-10 rounded-lg border border-[var(--border)] bg-white px-3 text-ink"
                    value={inviteRole}
                    onChange={(event) =>
                      setInviteRole(
                        event.target.value as Exclude<Role, "OWNER">,
                      )
                    }
                  >
                    {INVITE_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </label>
                <Button type="submit" disabled={inviting}>
                  {inviting ? "Sending…" : "Send invite"}
                </Button>
              </form>

              {devInviteToken ? (
                <p className="mt-3 break-all rounded-lg bg-bg-muted px-3 py-2 font-mono text-xs text-ink-muted">
                  Dev invite link:{" "}
                  <Link
                    href={`/invites/accept?token=${encodeURIComponent(devInviteToken)}`}
                    className="text-accent"
                  >
                    /invites/accept?token=…
                  </Link>
                </p>
              ) : null}

              {pendingInvites.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {pendingInvites.map((invite) => (
                    <li
                      key={invite.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-ink">{invite.email}</p>
                        <p className="text-xs text-ink-muted">
                          {invite.role} · expires{" "}
                          {new Date(invite.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => handleRevoke(invite.id)}
                      >
                        Revoke
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-ink-muted">
                  No pending invitations.
                </p>
              )}
            </section>
          ) : null}

          {canManageOrg(org.role) ? (
            <section className="mt-10 border-t border-[var(--border)] pt-8">
              <h2 className="text-sm font-semibold text-ink">API keys</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Use{" "}
                <code className="rounded bg-bg-muted px-1 py-0.5 font-mono">
                  Authorization: Bearer wghq_…
                </code>{" "}
                for machine access. Secrets are shown only once.
              </p>
              <form
                className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
                onSubmit={handleCreateApiKey}
              >
                <div className="flex-1">
                  <Input
                    label="Key name"
                    value={apiKeyName}
                    onChange={(event) => setApiKeyName(event.target.value)}
                    required
                    minLength={2}
                    placeholder="CI / scripts"
                  />
                </div>
                <Button type="submit" disabled={creatingKey}>
                  {creatingKey ? "Creating…" : "Create key"}
                </Button>
              </form>

              {createdSecret ? (
                <p className="mt-3 break-all rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 font-mono text-xs text-ink">
                  {createdSecret}
                </p>
              ) : null}

              {activeApiKeys.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {activeApiKeys.map((key) => (
                    <li
                      key={key.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-ink">{key.name}</p>
                        <p className="font-mono text-xs text-ink-muted">
                          {key.keyPrefix}…
                          {key.lastUsedAt
                            ? ` · last used ${new Date(key.lastUsedAt).toLocaleString()}`
                            : " · never used"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => void handleRevokeApiKey(key.id)}
                      >
                        Revoke
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-ink-muted">No active API keys.</p>
              )}
            </section>
          ) : null}

          {canManageOrg(org.role) ? (
            <section className="mt-10 border-t border-[var(--border)] pt-8">
              <h2 className="text-sm font-semibold text-ink">Audit log</h2>
              <p className="mt-1 text-xs text-ink-muted">
                Recent organization activity — who did what, and when.
              </p>
              {auditEvents.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {auditEvents.map((event) => (
                    <li
                      key={event.id}
                      className="rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-ink">
                            {ACTION_LABELS[event.action] ?? event.action}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {event.actorDisplayName ??
                              event.actorEmail ??
                              "System"}
                            {event.metadata &&
                            typeof event.metadata.email === "string"
                              ? ` · ${event.metadata.email}`
                              : null}
                            {event.metadata &&
                            typeof event.metadata.keyPrefix === "string"
                              ? ` · ${event.metadata.keyPrefix}…`
                              : null}
                          </p>
                        </div>
                        <time className="shrink-0 text-xs text-ink-muted">
                          {new Date(event.createdAt).toLocaleString()}
                        </time>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-ink-muted">
                  No audit events yet. Actions like invites and API keys will
                  appear here.
                </p>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
