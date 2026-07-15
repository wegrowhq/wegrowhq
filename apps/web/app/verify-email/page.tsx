"use client";

import type { UserProfile } from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { user, setSession, accessToken, refreshSession } = useAuth();

  const [status, setStatus] = useState<"verifying" | "success" | "error" | "idle">(
    token ? "verifying" : "idle",
  );
  const [error, setError] = useState<string | null>(
    token ? null : "Missing verification token.",
  );
  const [email, setEmail] = useState(user?.email ?? "");
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function verify() {
      try {
        const profile = await apiRequest<UserProfile>("/auth/verify-email", {
          method: "POST",
          body: { token },
        });

        if (cancelled) return;

        if (accessToken) {
          setSession({ accessToken, user: profile });
        } else {
          await refreshSession();
        }

        setStatus("success");
        window.setTimeout(() => router.replace("/"), 1500);
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setError(err instanceof Error ? err.message : "Verification failed");
      }
    }

    void verify();

    return () => {
      cancelled = true;
    };
  }, [token, accessToken, setSession, refreshSession, router]);

  async function handleResend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResending(true);
    setResent(false);
    setError(null);

    try {
      if (accessToken && user && !user.emailVerified) {
        await apiRequest("/auth/me/resend-verification", {
          method: "POST",
          accessToken,
        });
      } else {
        await apiRequest("/auth/resend-verification", {
          method: "POST",
          body: { email },
        });
      }
      setResent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend email");
    } finally {
      setResending(false);
    }
  }

  if (status === "verifying") {
    return (
      <AuthShell
        title="Verifying email"
        subtitle="Confirming your email address…"
        footer={
          <Link href="/" className="font-semibold text-accent">
            Back home
          </Link>
        }
      >
        <p className="text-sm text-ink-muted">Just a moment.</p>
      </AuthShell>
    );
  }

  if (status === "success") {
    return (
      <AuthShell
        title="Email verified"
        subtitle="Your email address is confirmed. Redirecting…"
        footer={
          <Link href="/" className="font-semibold text-accent">
            Continue to WeGrowHQ
          </Link>
        }
      >
        <p className="text-sm text-ink-muted">You’re all set.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Verification needed"
      subtitle={
        error ??
        "This link is invalid or has expired. Request a new verification email below."
      }
      footer={
        <Link href="/login" className="font-semibold text-accent">
          Back to sign in
        </Link>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleResend}>
        {!accessToken ? (
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        ) : (
          <p className="text-sm text-ink-muted">
            We’ll send a new link to <strong>{user?.email}</strong>.
          </p>
        )}
        {resent ? (
          <p className="text-sm text-accent">
            If an account needs verification, a new email is on its way.
          </p>
        ) : null}
        <Button type="submit" disabled={resending} className="w-full">
          {resending ? "Sending…" : "Resend verification email"}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailForm />
    </Suspense>
  );
}
