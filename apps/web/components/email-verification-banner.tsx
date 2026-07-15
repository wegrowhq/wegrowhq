"use client";

import { Button } from "@wegrowhq/ui";
import { useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export function EmailVerificationBanner() {
  const { user, accessToken } = useAuth();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!user || user.emailVerified || !accessToken) {
    return null;
  }

  async function handleResend() {
    setSending(true);
    setMessage(null);

    try {
      await apiRequest("/auth/me/resend-verification", {
        method: "POST",
        accessToken,
      });
      setMessage("Verification email sent. Check your inbox.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not send email");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="border-b border-accent/20 bg-accent-soft px-4 py-3">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">
            Verify your email to secure your account.
          </p>
          {message ? (
            <p className="mt-1 text-xs text-ink-muted">{message}</p>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">
              We sent a link to {user.email}. It expires in 24 hours.
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={sending}
          onClick={() => void handleResend()}
        >
          {sending ? "Sending…" : "Resend email"}
        </Button>
      </div>
    </div>
  );
}
