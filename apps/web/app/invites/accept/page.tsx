"use client";

import type {
  OrganizationDetail,
  OrganizationInvitePreview,
} from "@wegrowhq/types";
import { Button } from "@wegrowhq/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useOrg } from "@/lib/org-context";

const previewCache = new Map<string, Promise<OrganizationInvitePreview>>();

function loadInvitePreview(token: string): Promise<OrganizationInvitePreview> {
  const existing = previewCache.get(token);
  if (existing) return existing;

  const promise = apiRequest<OrganizationInvitePreview>(
    `/invites/preview?token=${encodeURIComponent(token)}`,
  );
  previewCache.set(token, promise);
  return promise;
}

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { user, accessToken, loading: authLoading } = useAuth();
  const { refreshOrganizations, setActiveOrgId } = useOrg();
  const [error, setError] = useState<string | null>(
    token ? null : "Missing invitation token.",
  );
  const [accepting, setAccepting] = useState(false);

  if (authLoading) {
    return (
      <AuthShell
        title="Accept invitation"
        subtitle="Loading…"
        footer={
          <Link href="/" className="font-semibold text-accent">
            Back home
          </Link>
        }
      >
        <p className="text-sm text-ink-muted">Checking your session…</p>
      </AuthShell>
    );
  }

  if (!token) {
    return (
      <AuthShell
        title="Accept invitation"
        subtitle="Invalid link"
        footer={
          <Link href="/" className="font-semibold text-accent">
            Back home
          </Link>
        }
      >
        <p className="text-sm text-red-600">{error}</p>
      </AuthShell>
    );
  }

  return (
    <Suspense
      fallback={
        <AuthShell
          title="Accept invitation"
          subtitle="Loading…"
          footer={
            <Link href="/" className="font-semibold text-accent">
              Back home
            </Link>
          }
        >
          <p className="text-sm text-ink-muted">Loading invitation…</p>
        </AuthShell>
      }
    >
      <AcceptInviteReady
        token={token}
        user={user}
        accessToken={accessToken}
        error={error}
        setError={setError}
        accepting={accepting}
        setAccepting={setAccepting}
        onAccepted={async (org) => {
          await refreshOrganizations();
          setActiveOrgId(org.id);
          router.push(`/orgs/${org.id}`);
        }}
      />
    </Suspense>
  );
}

function AcceptInviteReady({
  token,
  user,
  accessToken,
  error,
  setError,
  accepting,
  setAccepting,
  onAccepted,
}: {
  token: string;
  user: ReturnType<typeof useAuth>["user"];
  accessToken: string | null;
  error: string | null;
  setError: (value: string | null) => void;
  accepting: boolean;
  setAccepting: (value: boolean) => void;
  onAccepted: (org: OrganizationDetail) => Promise<void>;
}) {
  const preview = use(loadInvitePreview(token));
  const statusError =
    preview.status !== "pending" ? `This invitation is ${preview.status}.` : null;
  const displayError = error ?? statusError;

  const loginHref = `/login?next=${encodeURIComponent(`/invites/accept?token=${token}`)}`;
  const signupHref = `/signup?next=${encodeURIComponent(`/invites/accept?token=${token}`)}`;

  async function handleAccept() {
    if (!accessToken || !token) return;
    setAccepting(true);
    setError(null);

    try {
      const org = await apiRequest<OrganizationDetail>("/invites/accept", {
        method: "POST",
        accessToken,
        body: { token },
      });
      await onAccepted(org);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not accept invitation",
      );
    } finally {
      setAccepting(false);
    }
  }

  return (
    <AuthShell
      title="Accept invitation"
      subtitle={`Join ${preview.organizationName} as ${preview.role}.`}
      footer={
        <Link href="/" className="font-semibold text-accent">
          Back home
        </Link>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-lg border border-[var(--border)] bg-bg-muted/60 px-4 py-3 text-sm">
          <p className="font-medium text-ink">{preview.organizationName}</p>
          <p className="mt-1 text-ink-muted">
            Invited as{" "}
            <span className="font-medium text-ink">{preview.role}</span> · sent
            to <span className="font-medium text-ink">{preview.email}</span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Expires {new Date(preview.expiresAt).toLocaleString()}
          </p>
        </div>

        {displayError ? (
          <p className="text-sm text-red-600">{displayError}</p>
        ) : null}

        {!user || !accessToken ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink-muted">
              Sign in with{" "}
              <strong>{preview.email}</strong> to accept this invitation.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href={loginHref}>
                <Button type="button">Sign in</Button>
              </Link>
              <Link href={signupHref}>
                <Button type="button" variant="secondary">
                  Create account
                </Button>
              </Link>
            </div>
          </div>
        ) : preview.status === "pending" ? (
          <div className="flex flex-col gap-3">
            {user.email.toLowerCase() !== preview.email.toLowerCase() ? (
              <p className="text-sm text-amber-700">
                You&apos;re signed in as {user.email}. This invite was sent to{" "}
                {preview.email}.
              </p>
            ) : null}
            <Button
              type="button"
              onClick={() => void handleAccept()}
              disabled={accepting || Boolean(displayError)}
            >
              {accepting ? "Joining…" : "Accept invitation"}
            </Button>
          </div>
        ) : null}
      </div>
    </AuthShell>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Accept invitation"
          subtitle="Loading…"
          footer={
            <Link href="/" className="font-semibold text-accent">
              Back home
            </Link>
          }
        >
          <p className="text-sm text-ink-muted">Loading invitation…</p>
        </AuthShell>
      }
    >
      <AcceptInviteForm />
    </Suspense>
  );
}
