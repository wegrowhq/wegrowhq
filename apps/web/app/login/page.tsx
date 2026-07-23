"use client";

import type { AuthTokensResponse, LoginResponse } from "@wegrowhq/types";
import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthDivider } from "@/components/auth-divider";
import { AuthShell } from "@/components/auth-shell";
import { OAuthGoogleButton } from "@/components/oauth-google-button";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactorToken, setTwoFactorToken] = useState(
    searchParams.get("two_factor_token") ?? "",
  );
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(
    searchParams.get("oauth_error"),
  );
  const [submitting, setSubmitting] = useState(false);

  const needsTwoFactor = Boolean(twoFactorToken);

  const nextPath = (() => {
    const raw = searchParams.get("next");
    if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
      return "/";
    }
    return raw;
  })();

  async function completeSession(session: AuthTokensResponse) {
    setSession(session);
    router.push(nextPath);
  }

  async function handlePasswordSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await apiRequest<LoginResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      if ("requiresTwoFactor" in result) {
        setTwoFactorToken(result.twoFactorToken);
        return;
      }

      await completeSession(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTwoFactorSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const session = await apiRequest<AuthTokensResponse>(
        "/auth/2fa/verify-login",
        {
          method: "POST",
          body: { twoFactorToken, code },
        },
      );
      await completeSession(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (needsTwoFactor) {
    return (
      <AuthShell
        title="Two-factor authentication"
        subtitle="Enter the 6-digit code from your authenticator app, or a recovery code."
        footer={
          <button
            type="button"
            className="font-semibold text-accent"
            onClick={() => {
              setTwoFactorToken("");
              setCode("");
              setError(null);
            }}
          >
            Back to sign in
          </button>
        }
      >
        <form className="flex flex-col gap-4" onSubmit={handleTwoFactorSubmit}>
          <Input
            label="Authentication code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="123456"
            required
          />
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Verifying…" : "Verify and continue"}
          </Button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your WeGrowHQ workspace."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-semibold text-accent">
            Create one
          </Link>
        </>
      }
    >
      <OAuthGoogleButton />
      <AuthDivider />
      <form className="flex flex-col gap-4" onSubmit={handlePasswordSubmit}>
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
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-accent hover:text-accent-hover"
          >
            Forgot password?
          </Link>
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
