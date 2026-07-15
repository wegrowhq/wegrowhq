"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { useAuth } from "@/lib/auth-context";

export default function OAuthCallbackPage() {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function completeOAuth() {
      try {
        await refreshSession();
        if (!cancelled) {
          router.replace("/");
        }
      } catch {
        if (!cancelled) {
          setError("Google sign-in failed. Please try again.");
        }
      }
    }

    void completeOAuth();

    return () => {
      cancelled = true;
    };
  }, [refreshSession, router]);

  return (
    <AuthShell
      title="Signing you in"
      subtitle="Finishing Google sign-in…"
      footer={
        error ? (
          <a href="/login" className="font-semibold text-accent">
            Back to sign in
          </a>
        ) : (
          "Just a moment."
        )
      }
    >
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <p className="text-sm text-ink-muted">Connecting your account…</p>
      )}
    </AuthShell>
  );
}
