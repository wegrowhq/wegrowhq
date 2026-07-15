"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@wegrowhq/ui";
import { useRequireAuth } from "@/lib/use-require-auth";

const navItems = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/security", label: "Security" },
] as const;

export function SettingsShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { user, loading, logout } = useRequireAuth();

  if (loading || !user) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-sm text-ink-muted">Loading…</p>
      </main>
    );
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
          <Button variant="ghost" onClick={() => void logout()}>
            Sign out
          </Button>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white/90 p-8 shadow-sm backdrop-blur">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            {title}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{description}</p>

          <nav className="mt-6 flex gap-2 border-b border-[var(--border)] pb-4">
            {navItems.map((item) => (
              <SettingsNavLink key={item.href} href={item.href}>
                {item.label}
              </SettingsNavLink>
            ))}
          </nav>

          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}

function SettingsNavLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = pathname === href;

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:bg-bg-muted hover:text-ink aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent"
    >
      {children}
    </Link>
  );
}
