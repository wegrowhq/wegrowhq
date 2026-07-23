"use client";

import type { AuthTokensResponse } from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthDivider } from "@/components/auth-divider";
import { AuthShell } from "@/components/auth-shell";
import { OAuthGoogleButton } from "@/components/oauth-google-button";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/";
  }
  return raw;
}

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession } = useAuth();
  const nextPath = safeNextPath(searchParams.get("next"));
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const session = await apiRequest<AuthTokensResponse>("/auth/signup", {
        method: "POST",
        body: { email, password, displayName },
      });
      setSession(session);
      router.push(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setSubmitting(false);
    }
  }

  const loginHref =
    nextPath === "/"
      ? "/login"
      : `/login?next=${encodeURIComponent(nextPath)}`;

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start planning and shipping work with WeGrowHQ."
      footer={
        <>
          Already have an account?{" "}
          <Link href={loginHref} className="font-semibold text-accent">
            Sign in
          </Link>
        </>
      }
    >
      <OAuthGoogleButton label="Sign up with Google" />
      <AuthDivider />
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <Input
          label="Display name"
          autoComplete="name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          required
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={8}
          required
        />
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Create your account"
          subtitle="Loading…"
          footer={
            <Link href="/login" className="font-semibold text-accent">
              Sign in
            </Link>
          }
        >
          <p className="text-sm text-ink-muted">Loading…</p>
        </AuthShell>
      }
    >
      <SignupForm />
    </Suspense>
  );
}
