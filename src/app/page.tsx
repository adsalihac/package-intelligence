import { FeatureGrid, StatTiles } from "@/components/landing/feature-grid";
import { FutureFeatures } from "@/components/landing/future-features";
import { Hero } from "@/components/landing/hero";
import { PackageAnalyzer } from "@/components/landing/package-analyzer";
import { SectionHeading } from "@/components/landing/section-heading";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

const repoUrl = "https://github.com/adsalihac/package-intelligence";
const owner = "adsalihac";
const repo = "package-intelligence";

const formatStarCount = (count: number) => {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return `${count}`;
};

const parseShieldsMessage = (message: string) => {
  const normalized = message.trim().toLowerCase();
  if (normalized.endsWith("k") || normalized.endsWith("m")) {
    return message;
  }
  const parsed = Number.parseInt(normalized, 10);
  return Number.isNaN(parsed) ? null : formatStarCount(parsed);
};

async function getStarCountLabel() {
  const token = process.env.GITHUB_TOKEN;
  const apiHeaders: HeadersInit = {
    Accept: "application/vnd.github+json",
    "User-Agent": "package-intelligence-app",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  if (token) {
    apiHeaders.Authorization = `Bearer ${token}`;
  }


  try {
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: apiHeaders,
      next: { revalidate: 3600 },
    });
    if (!response.ok) {
      throw new Error("GitHub API request failed");
    }
    const data = (await response.json()) as { stargazers_count?: number };
    if (typeof data.stargazers_count === "number") {
      return formatStarCount(data.stargazers_count);
    }
  } catch {
    // Fallback source when the GitHub API fails or is rate-limited.
  }

  try {
    const shieldsResponse = await fetch(
      `https://img.shields.io/github/stars/${owner}/${repo}.json`,
      { next: { revalidate: 3600 } }
    );

    if (!shieldsResponse.ok) {
      return null;
    }

    const shieldsData = (await shieldsResponse.json()) as { message?: string };
    if (!shieldsData.message) {
      return null;
    }

    return parseShieldsMessage(shieldsData.message);
  } catch {
    return null;
  }
}

export default async function Home() {
  const starCountLabel = await getStarCountLabel();

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div aria-hidden="true" className="aurora pointer-events-none absolute inset-x-0 top-0 h-[1100px]" />

      <div className="relative">
        <SiteHeader
          links={[
            { href: "#features", label: "Features" },
            { href: "/changelog", label: "Changelog" },
            {
              href: repoUrl,
              label: starCountLabel === null ? "GitHub" : `GitHub ★ ${starCountLabel}`,
              external: true,
            },
          ]}
          cta={{ href: "#analyzer", label: "Analyze a project" }}
        />

        <main className="px-4 pb-24 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <Hero />
          </div>

          <PackageAnalyzer />

          <div className="mx-auto mt-20 max-w-6xl">
            <StatTiles />
          </div>

          <section id="features" className="mx-auto max-w-6xl scroll-mt-28 py-24 md:py-32">
            <SectionHeading
              eyebrow="Features"
              title="Everything between a package.json"
              accent="and a safe upgrade."
            />
            <FeatureGrid />
          </section>

          <div className="mx-auto max-w-6xl">
            <FutureFeatures />
          </div>
        </main>

        <SiteFooter />
      </div>
    </div>
  );
}
