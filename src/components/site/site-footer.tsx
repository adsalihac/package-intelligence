import Link from "next/link";

const repoUrl = "https://github.com/adsalihac/package-intelligence";
const productHuntUrl =
  "https://www.producthunt.com/products/package-intelligence?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-package-intelligence";
const productHuntAlt =
  "Package Intelligence - React Native & Expo Dependency Insights | Product Hunt";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-7 text-sm text-muted-foreground sm:flex-row sm:items-center">
        <span>package intelligence © 2026</span>
        <div className="flex flex-wrap items-center gap-1">
          <Link
            href="/changelog"
            className="flex min-h-11 items-center px-3 transition-colors hover:text-foreground"
          >
            Changelog
          </Link>
          <a
            href={repoUrl}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center px-3 transition-colors hover:text-foreground"
          >
            GitHub
          </a>
          <a
            href="https://buymeacoffee.com/adsalihac"
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center px-3 transition-colors hover:text-foreground"
          >
            Buy me a coffee
          </a>
          <a
            href={productHuntUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Package Intelligence on Product Hunt"
            className="ml-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1159438&theme=light"
              alt={productHuntAlt}
              className="block h-auto w-[140px] dark:hidden"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1159438&theme=dark"
              alt={productHuntAlt}
              className="hidden h-auto w-[140px] dark:block"
            />
          </a>
        </div>
      </div>
    </footer>
  );
}
