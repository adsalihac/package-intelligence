import Link from "next/link";
import { Package } from "lucide-react";

import { ThemeToggle } from "@/components/landing/theme-toggle";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Package Intelligence home"
      className={cn(
        "flex min-h-11 items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-[30px] items-center justify-center rounded-[9px] bg-[linear-gradient(135deg,#0d9488,#2f6bff)] text-white"
      >
        <Package size={17} strokeWidth={2} />
      </span>
      <span className="hidden sm:inline">package intelligence</span>
    </Link>
  );
}

type NavLink = { href: string; label: string; external?: boolean };

export function SiteHeader({
  links = [],
  cta,
}: {
  links?: NavLink[];
  cta?: NavLink;
}) {
  return (
    <header className="sticky top-4 z-30 px-4">
      <div className="glass mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full py-2 pl-5 pr-2">
        <Logo />
        <nav className="flex items-center gap-1 text-sm text-muted-foreground">
          {links.map((link) =>
            link.external ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="hidden min-h-11 items-center px-3.5 transition-colors hover:text-foreground md:flex"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                className="hidden min-h-11 items-center px-3.5 transition-colors hover:text-foreground md:flex"
              >
                {link.label}
              </Link>
            )
          )}
          <ThemeToggle />
          {cta ? (
            <Link
              href={cta.href}
              className="ml-1 flex min-h-11 items-center rounded-full bg-primary px-[18px] font-medium text-primary-foreground transition-colors hover:bg-primary/85"
            >
              {cta.label}
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
