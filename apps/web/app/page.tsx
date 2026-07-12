import { ArrowRight } from "lucide-react";
import { Button } from "@wegrowhq/ui";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 ink-bg moss-glow" />

      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-accent">
          WeGrowHQ Core
        </p>

        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          Your workspace for planning, tracking, and shipping work.
        </h1>

        <p className="mt-5 max-w-2xl text-lg text-ink-muted">
          Phase 0 foundation is live. The app shell shares the same design
          tokens as wegrowhq.com and docs.wegrowhq.com.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button>Get started</Button>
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

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {[
            { label: "Frontend", value: "Next.js 16 + Tailwind 4" },
            { label: "Backend", value: "NestJS API" },
            { label: "Monorepo", value: "Turborepo + pnpm" },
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
