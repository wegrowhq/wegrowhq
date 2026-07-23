"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@wegrowhq/ui";
import { EmailVerificationBanner } from "@/components/email-verification-banner";
import { OrgSwitcher } from "@/components/org-switcher";
import { useAuth } from "@/lib/auth-context";
import { useOrg } from "@/lib/org-context";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export default function HomePage() {
  const { user, loading, logout } = useAuth();
  const { activeOrg, organizations } = useOrg();

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 ink-bg moss-glow" />
      <EmailVerificationBanner />

      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-accent">
          WeGrowHQ Core
        </p>

        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          Your workspace for planning, tracking, and shipping work.
        </h1>

        <p className="mt-5 max-w-2xl text-lg text-ink-muted">
          Phase 2 foundations are in place — organizations, invites, API keys,
          and an audit log. Project management comes next.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {loading ? (
            <Button disabled>Loading…</Button>
          ) : user ? (
            <>
              <span className="text-sm font-medium text-ink">
                Signed in as {user.displayName}
              </span>
              <Link href="/settings/profile">
                <Button variant="secondary">Profile</Button>
              </Link>
              <Link href="/settings/security">
                <Button variant="secondary">Security</Button>
              </Link>
              <Button variant="secondary" onClick={() => void logout()}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/signup">
                <Button>Get started</Button>
              </Link>
              <Link href="/login">
                <Button variant="secondary">Sign in</Button>
              </Link>
            </>
          )}
          <a
            href={`${apiUrl}/health`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-accent hover:text-accent-hover"
            target="_blank"
            rel="noreferrer"
          >
            Check API health
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        {user ? (
          <div className="mt-10 space-y-4 rounded-2xl border border-[var(--border)] bg-white/90 p-6 shadow-sm backdrop-blur">
            <OrgSwitcher />
            {activeOrg ? (
              <p className="text-sm text-ink-muted">
                Active:{" "}
                <span className="font-medium text-ink">{activeOrg.name}</span>{" "}
                <span className="font-mono text-xs">({activeOrg.slug})</span> ·{" "}
                {activeOrg.role}
              </p>
            ) : organizations.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Create an organization to start inviting teammates and projects.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {[
            { label: "Frontend", value: "Next.js 16 + Tailwind 4" },
            { label: "Backend", value: "NestJS + JWT sessions" },
            { label: "Tenancy", value: "Org-scoped RBAC" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[var(--border)] bg-white/80 p-4 backdrop-blur"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                {item.label}
              </p>
              <p className="mt-1 text-sm font-medium text-ink">{item.value}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
