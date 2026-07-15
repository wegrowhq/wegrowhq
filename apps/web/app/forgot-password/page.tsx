"use client";

import { Button, Input } from "@wegrowhq/ui";
import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { apiRequest } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setResetToken(null);

    try {
      const result = await apiRequest<{ resetToken?: string }>(
        "/auth/forgot-password",
        {
          method: "POST",
          body: { email },
        },
      );

      setMessage(
        "If an account exists for that email, a reset link has been sent.",
      );

      if (result.resetToken) {
        setResetToken(result.resetToken);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Request failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email and we’ll send reset instructions."
      footer={
        <Link href="/login" className="font-semibold text-accent">
          Back to sign in
        </Link>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        {message ? <p className="text-sm text-ink-muted">{message}</p> : null}
        {resetToken ? (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-ink-muted">
            Dev mode reset link:{" "}
            <Link
              href={`/reset-password?token=${encodeURIComponent(resetToken)}`}
              className="font-semibold text-accent"
            >
              /reset-password
            </Link>
          </p>
        ) : null}
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Sending…" : "Send reset link"}
        </Button>
      </form>
    </AuthShell>
  );
}
