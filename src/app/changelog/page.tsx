import type { Metadata } from "next";

import { Badge } from "@/components/ui/badge";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { CHANGELOG, type ChangelogEntry } from "@/lib/changelog";

export const metadata: Metadata = {
  title: "Changelog — Package Intelligence",
  description:
    "Track Package Intelligence feature changes, improvements, and fixes by version.",
};

const changeStyle: Record<ChangelogEntry["changes"][number]["type"], string> = {
  New: "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200",
  Improved: "border-transparent bg-sky-50 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200",
  Fixed: "border-transparent bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200",
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00Z`));

export default function ChangelogPage() {
  const latest = CHANGELOG[0];

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div aria-hidden="true" className="aurora pointer-events-none absolute inset-x-0 top-0 h-[760px]" />
      <div className="relative">
        <SiteHeader
          links={[{ href: "/#features", label: "Features" }]}
          cta={{ href: "/#analyzer", label: "Analyze a project" }}
        />
        <main className="mx-auto max-w-4xl px-4 pb-24 sm:px-6">
          <section className="pb-16 pt-20 text-center sm:pt-24">
            <p className="eyebrow">Latest v{latest.version}</p>
            <h1 className="display mt-4 text-[clamp(3rem,7vw,5.25rem)] text-foreground">
              What changed,
              <br />
              <span className="text-gradient">version by version.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
              Feature changes, improvements, and fixes for Package Intelligence.
            </p>
          </section>

          <section className="flex flex-col gap-5">
            {CHANGELOG.map((entry) => (
              <article
                key={entry.version}
                className="rounded-[32px] bg-card p-6 shadow-[0_24px_50px_-30px_rgb(20_60_110/0.3)] ring-1 ring-foreground/[0.07] sm:p-8 dark:shadow-none"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 className="text-[26px] font-semibold leading-[1.15] tracking-[-0.03em] text-foreground">
                    <span className="font-mono text-[0.8em] text-brand">v{entry.version}</span>{" "}
                    {entry.title}
                  </h2>
                  <time dateTime={entry.date} className="text-sm text-muted-foreground">
                    {formatDate(entry.date)}
                  </time>
                </div>
                <p className="mt-2 max-w-2xl text-muted-foreground">{entry.summary}</p>

                <ul className="mt-6 flex flex-col gap-2">
                  {entry.changes.map((change) => (
                    <li
                      key={`${entry.version}-${change.type}-${change.text}`}
                      className="flex flex-col gap-2 rounded-2xl bg-muted px-4 py-3 sm:flex-row sm:items-center sm:gap-3"
                    >
                      <Badge className={`shrink-0 self-start sm:self-auto ${changeStyle[change.type]}`}>
                        {change.type}
                      </Badge>
                      <p className="text-sm leading-6 text-foreground">{change.text}</p>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </section>
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}
