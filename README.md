<h1 align="center">Package Intelligence</h1>

<p align="center">
  <strong>Know every package before you upgrade.</strong><br />
  Drop in a <code>package.json</code> and see which React Native and Expo dependencies are dead,<br />
  which block the New Architecture, and what Expo already replaces.
</p>

<p align="center">
  <a href="https://www.producthunt.com/products/package-intelligence?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-package-intelligence" target="_blank" rel="noopener noreferrer"><img alt="Package Intelligence - React Native &amp; Expo Dependency Insights | Product Hunt" width="250" height="54" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1159438&amp;theme=light&amp;t=1780231271902"></a>
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="Package Intelligence home page with the package.json input" width="900" />
</p>

---

## What you get

Paste a `package.json` (or upload one, import a GitHub repo, or add a lock file) and get a health report for the whole project:

<p align="center">
  <img src="docs/screenshots/report.png" alt="Health report with score, blocking issues, New Architecture readiness, Expo replacements and install size" width="900" />
</p>

- **A verdict, not a wall of cards.** The report opens with how many packages block your upgrade, an overall health score, and four numbers that matter: blocking issues, New Architecture readiness, Expo replacements, and install size.
- **Fix queue.** Every finding becomes a task ordered by impact. Pick one to see the replacement command, the migration steps, and mark it fixed.
- **Packages.** Searchable, sortable table with health, status, death risk, New Architecture, Expo Go, bundle impact, npm size, downloads, and last release. Tick two packages to compare them side by side.
- **Upgrade path.** Expo SDK or React Native version check against the latest release, step-by-step guidance, and the packages most likely to block the upgrade.
- **Expo migration.** React Native packages mapped to the Expo module that replaces them, with a recipe for each.
- **Risk.** Archived, deprecated, and unmaintained dependencies, the highest-risk packages, and packages that do the same job.
- **Bundle.** Estimated APK/IPA impact, install size from npm, and weekly download rankings.
- **Platforms.** iOS, Android, Web, tvOS, visionOS, Windows, and Expo Go support from React Native Directory.
- **PR policy.** A CI-ready checklist for dependency update pull requests, plus a shareable report link and a README badge.

<p align="center">
  <img src="docs/screenshots/fix-queue.png" alt="Fix queue with a selected task showing the upgrade command and steps" width="900" />
</p>

### Also included

- **Will this package survive?** Check any single npm package for release recency, bus factor, contributors, and risk level.
- **Shareable reports.** Report links encode the `package.json` in the URL hash, so they open at `/report` without storing project data on a server.
- **Markdown export** of the full report.
- **Light and dark themes.**

<p align="center">
  <img src="docs/screenshots/report-dark.png" alt="Health report in dark mode" width="900" />
</p>

---

## Getting started

### Prerequisites

- Node.js `^22.22.2`, `^24.15.0`, or `>=26`
- npm 9+

### Install and run

```bash
git clone https://github.com/adsalihac/package-intelligence.git
cd package-intelligence
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and select **Load sample** to see a full report.

### Environment variables

| Variable       | Required | Purpose                                                                                       |
| -------------- | -------- | --------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN` | No       | Raises GitHub API rate limits for repo import, repository stats, and the star count in the header. |

Without a token, the app still works but GitHub requests use the lower anonymous rate limit.

### Scripts

```bash
npm run dev    # start the dev server
npm run build  # production build
npm run start  # run the production build
npm run lint   # run ESLint
```

---

## How it works

Analysis runs in the browser from your `package.json`. Live data comes from three API routes:

| Route                | Data                                                                 |
| -------------------- | -------------------------------------------------------------------- |
| `/api/analyze`       | npm registry, React Native Directory, and GitHub repository details |
| `/api/import-github` | `package.json` and `package-lock.json` from a public GitHub repo     |
| `/api/survive`       | npm and GitHub data for a single package survivability check         |

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router) and React 19
- Tailwind CSS v4 with Geist and Geist Mono
- [Base UI](https://base-ui.com) primitives, Framer Motion, Lucide icons

## Project structure

```
src/
├─ app/
│  ├─ page.tsx              # landing page and analyzer
│  ├─ report/page.tsx       # shared report viewer
│  ├─ changelog/page.tsx    # version history
│  ├─ api/                  # analyze, import-github, survive
│  ├─ globals.css           # theme tokens and utilities
│  └─ layout.tsx
├─ components/
│  ├─ landing/              # hero, analyzer, feature grid, roadmap
│  ├─ report/               # public report viewer
│  ├─ site/                 # header and footer
│  └─ ui/                   # button, card, badge, tabs, inputs, table
└─ lib/                     # changelog, sample package, report helpers
```

---

## Contributing

1. Fork the repository and create a branch from `main`.
2. Make focused changes with clear commits.
3. Run the checks:
   ```bash
   npm run lint
   npm run build
   ```
4. Open a pull request with a short summary and screenshots for UI changes.

See the [changelog](src/lib/changelog.ts) for what has shipped.

## License

MIT. See [LICENSE](LICENSE).
