"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Glasses,
  Globe,
  Share2,
  Star,
  Tv,
  Upload,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  type RNDirData,
  fetchRNDirectoryData,
  formatBytes,
  formatDownloads,
  formatRelativeDate,
} from "@/lib/rn-directory";
import { badgeColor } from "@/lib/public-report";
import { SAMPLE_PACKAGE_JSON } from "@/lib/sample-package";

// ─── Types ────────────────────────────────────────────────────────────────────

type PackageCategory = "Dependency" | "Dev Dependency";
type BundleImpact = "Low" | "Medium" | "High";
type PackageStatus = "Healthy" | "Needs Review" | "Deprecated" | "Archived" | "Outdated";
type RiskLevel = "Low" | "Medium" | "High";
type Better = "a" | "b" | "equal" | "none";

type PackageInsight = {
  name: string;
  version: string;
  category: PackageCategory;
  healthScore: number;
  healthGrade: string;
  expoCompatible: boolean;
  newArchitecture: boolean;
  bundleImpact: BundleImpact;
  status: PackageStatus;
  recommendation: string;
};

type EnrichedInsight = PackageInsight & {
  hasLiveData: boolean;
  platforms?: { ios: boolean; android: boolean; web: boolean; tvos: boolean; visionos: boolean; windows: boolean };
  weekDownloads?: number;
  stars?: number;
  lastRelease?: string;
  npmSize?: number;
  rnScore?: number;
  rnAlternatives?: string[];
  expoGo?: boolean;
  isUnmaintained?: boolean;
  unmaintainedReason?: string;
  isDeprecated?: boolean;
  deprecatedMessage?: string;
  isArchived?: boolean;
  deathRiskScore?: number;
  deathRiskLevel?: RiskLevel;
};

type PackageJson = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

type SurviveReport = {
  packageName: string;
  lastRelease?: string;
  contributorCount: number | null;
  busFactor: number | null;
  riskLevel: RiskLevel;
  riskScore: number;
  repo?: { owner: string; repo: string };
};

type GitHubImportResponse = {
  owner: string;
  repo: string;
  branch: string;
  packageJson: { path: string; content: string };
  lockfile?: { path: string; content: string };
};

type ProjectType = "Expo" | "React Native" | "Unknown";
type DuplicateGroup = { category: string; packages: string[] };
type PolicyStatus = "Pass" | "Warn" | "Fail";

// ─── Static data ──────────────────────────────────────────────────────────────

const DEMO_ALTERNATIVES: Record<string, string> = {
  "react-native-fast-image": "expo-image",
  "react-native-video": "expo-video",
  "react-native-image-picker": "expo-image-picker",
  "react-native-document-picker": "expo-document-picker",
  "react-native-linear-gradient": "expo-linear-gradient",
  "react-native-camera": "expo-camera",
  "react-native-maps": "expo-location",
  "@react-native-async-storage/async-storage": "expo-secure-store",
  "react-native-async-storage": "expo-secure-store",
};

const MIGRATION_NOTES: Record<string, string[]> = {
  "react-native-fast-image": [
    "Install with `npx expo install expo-image`.",
    "Replace `FastImage` imports with `Image` from `expo-image`.",
    "Map `source={{ uri }}` directly, then review caching and placeholder props.",
  ],
  "react-native-video": [
    "Install with `npx expo install expo-video`.",
    "Move playback state into Expo's video player hook or player instance.",
    "Retest background playback, fullscreen, and native controls on each platform.",
  ],
  "react-native-image-picker": [
    "Install with `npx expo install expo-image-picker`.",
    "Replace picker callbacks with async `launchImageLibraryAsync` or `launchCameraAsync` calls.",
    "Audit permission copy for camera and media-library access.",
  ],
  "react-native-document-picker": [
    "Install with `npx expo install expo-document-picker`.",
    "Replace native picker calls with `getDocumentAsync`.",
    "Normalize returned asset arrays before passing files into upload code.",
  ],
  "react-native-linear-gradient": [
    "Install with `npx expo install expo-linear-gradient`.",
    "Replace imports with `LinearGradient` from `expo-linear-gradient`.",
    "Verify color stop order and layout sizing after the swap.",
  ],
  "react-native-camera": [
    "Install with `npx expo install expo-camera`.",
    "Replace camera view usage with Expo Camera APIs.",
    "Recheck barcode scanning, permissions, and native configuration.",
  ],
  "react-native-maps": [
    "Confirm whether the app needs maps or only location APIs.",
    "Use `expo-location` for device location and keep `react-native-maps` only for map rendering.",
    "Retest permission flows and background-location requirements.",
  ],
  "@react-native-async-storage/async-storage": [
    "Use `expo-secure-store` only for small sensitive values.",
    "Keep AsyncStorage for larger non-sensitive state, or split storage by data type.",
    "Add a migration that reads old keys once and writes them to the new store.",
  ],
  "react-native-async-storage": [
    "Replace the legacy package with `@react-native-async-storage/async-storage` or `expo-secure-store`.",
    "Move sensitive tokens to SecureStore.",
    "Remove stale imports after migrating persisted keys.",
  ],
};

const FUNCTIONAL_GROUPS: Record<string, string[]> = {
  "Image Loading": ["react-native-fast-image", "expo-image", "react-native-image-loading"],
  "Video Playback": ["react-native-video", "expo-video", "expo-av"],
  "Camera": ["react-native-camera", "expo-camera", "react-native-vision-camera"],
  "Image Picker": ["react-native-image-picker", "expo-image-picker", "react-native-image-crop-picker"],
  "Document Picker": ["react-native-document-picker", "expo-document-picker"],
  "Gradients": ["react-native-linear-gradient", "expo-linear-gradient"],
  "Maps": ["react-native-maps", "expo-location", "react-native-mapbox-gl"],
  "Navigation": ["@react-navigation/native", "expo-router", "react-native-navigation"],
  "Storage": [
    "@react-native-async-storage/async-storage",
    "react-native-async-storage",
    "expo-secure-store",
    "expo-file-system",
  ],
  "Push Notifications": [
    "expo-notifications",
    "@react-native-firebase/messaging",
    "react-native-push-notification",
  ],
};

const ARCHIVED = new Set(["react-native-camera"]);
const DEPRECATED = new Set(["react-native-document-picker"]);
const HEAVY = new Set(["react-native-video", "react-native-fast-image", "react-native-camera"]);

// ─── Style maps ───────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<PackageStatus, string> = {
  Healthy: "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200",
  "Needs Review": "border-transparent bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200",
  Deprecated: "border-transparent bg-rose-50 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200",
  Archived: "border-transparent bg-orange-50 text-orange-700 dark:bg-orange-400/15 dark:text-orange-200",
  Outdated: "border-transparent bg-sky-50 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200",
};

const IMPACT_STYLES: Record<BundleImpact, string> = {
  Low: "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200",
  Medium: "border-transparent bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200",
  High: "border-transparent bg-rose-50 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200",
};

const RISK_LEVEL_STYLES: Record<RiskLevel, string> = {
  Low: "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200",
  Medium: "border-transparent bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200",
  High: "border-transparent bg-rose-50 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const grade = (s: number) =>
  s >= 95 ? "A+" : s >= 90 ? "A" : s >= 80 ? "B" : s >= 70 ? "C" : s >= 60 ? "D" : "F";

const hash = (v: string) =>
  Array.from(v).reduce((a, c) => (a + c.charCodeAt(0) * 7) % 100, 0);

const impactScore = (i: BundleImpact) => (i === "High" ? 3 : i === "Medium" ? 2 : 1);

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const majorOf = (v?: string) => {
  if (!v) return null;
  const m = /(\d+)/.exec(v);
  return m ? parseInt(m[1], 10) : null;
};

const parseJson = (raw: string) => {
  const p = JSON.parse(raw) as PackageJson;
  return { dependencies: p.dependencies ?? {}, devDependencies: p.devDependencies ?? {} };
};

const parseLock = (raw: string): Record<string, string> => {
  try {
    const lock = JSON.parse(raw) as {
      packages?: Record<string, { version?: string }>;
      dependencies?: Record<string, { version?: string }>;
    };
    const out: Record<string, string> = {};
    if (lock.packages) {
      for (const [path, pkg] of Object.entries(lock.packages)) {
        if (!path.startsWith("node_modules/")) continue;
        const name = path.replace(/^node_modules\//, "");
        if (pkg.version) out[name] = pkg.version;
      }
    } else if (lock.dependencies) {
      for (const [name, dep] of Object.entries(lock.dependencies)) {
        if (dep.version) out[name] = dep.version;
      }
    }
    return out;
  } catch { return {}; }
};

const detectProject = (p: PackageJson): ProjectType => {
  const d = p.dependencies ?? {};
  if (typeof d.expo === "string") return "Expo";
  if (typeof d["react-native"] === "string") return "React Native";
  return "Unknown";
};

const buildBase = (name: string, version: string, category: PackageCategory): PackageInsight => {
  const h = hash(name);
  const alt = DEMO_ALTERNATIVES[name];
  const archived = ARCHIVED.has(name);
  const deprecated = DEPRECATED.has(name);
  const expoCompatible = name.startsWith("expo-") || !!alt || h > 58;
  const newArchitecture = !archived && !deprecated && (name.startsWith("expo-") || h > 62);
  const bundleImpact: BundleImpact = HEAVY.has(name) ? "High" : h > 70 ? "Medium" : "Low";

  let healthScore = 60 + (h % 31);
  if (expoCompatible) healthScore += 4;
  if (newArchitecture) healthScore += 4;
  if (alt) healthScore += 3;
  if (bundleImpact === "High") healthScore -= 8;
  if (bundleImpact === "Medium") healthScore -= 4;
  if (deprecated) healthScore = 28;
  if (archived) healthScore = 22;
  healthScore = Math.max(0, Math.min(100, healthScore));

  const status: PackageStatus = deprecated ? "Deprecated" : archived ? "Archived"
    : healthScore < 50 ? "Needs Review" : healthScore < 65 ? "Outdated" : "Healthy";

  const recommendation = alt ? `Use ${alt}`
    : status === "Outdated" ? "Upgrade to latest release"
    : status === "Needs Review" ? "Audit usage and verify maintenance"
    : status === "Archived" ? "Replace or fork for maintenance"
    : status === "Deprecated" ? "Plan migration away" : "—";

  return { name, version, category, healthScore, healthGrade: grade(healthScore), expoCompatible, newArchitecture, bundleImpact, status, recommendation };
};

const enrich = (base: PackageInsight, live?: RNDirData): EnrichedInsight => {
  if (!live) {
    const fallbackRiskScore = base.status === "Deprecated"
      ? 72
      : base.status === "Archived"
      ? 82
      : base.status === "Needs Review"
      ? 48
      : base.status === "Outdated"
      ? 30
      : 8;
    return {
      ...base,
      hasLiveData: false,
      isUnmaintained: false,
      isDeprecated: base.status === "Deprecated",
      isArchived: base.status === "Archived",
      deathRiskScore: fallbackRiskScore,
      deathRiskLevel: fallbackRiskScore >= 70 ? "High" : fallbackRiskScore >= 35 ? "Medium" : "Low",
    };
  }

  const isArchived = live.github?.isArchived ?? false;
  const isDeprecated = live.deprecated ?? base.status === "Deprecated";
  const isUnmaintained = live.unmaintained ?? false;

  let deathRiskScore = 0;
  if (isArchived) deathRiskScore += 62;
  if (isDeprecated) deathRiskScore += 46;
  if (isUnmaintained) deathRiskScore += 34;
  if (base.bundleImpact === "High") deathRiskScore += 8;
  if (base.status === "Needs Review") deathRiskScore += 12;
  if (base.status === "Outdated") deathRiskScore += 6;
  deathRiskScore = clamp(deathRiskScore, 0, 100);

  const deathRiskLevel: RiskLevel = deathRiskScore >= 70 ? "High" : deathRiskScore >= 35 ? "Medium" : "Low";

  let hs = base.healthScore;
  if (live.score !== undefined) {
    // The directory reports scores as 0–1 for some packages and 0–100 for others.
    const liveScore = clamp(Math.round(live.score <= 1 ? live.score * 100 : live.score), 0, 100);
    hs = Math.round((hs + liveScore) / 2);
  }
  if (isUnmaintained) hs = Math.min(hs, 35);
  if (isDeprecated) hs = Math.min(hs, 30);
  if (isArchived) hs = Math.min(hs, 24);

  const nextStatus: PackageStatus = isArchived
    ? "Archived"
    : isDeprecated
    ? "Deprecated"
    : isUnmaintained && base.status === "Healthy"
    ? "Needs Review"
    : base.status;

  const recommendation = isArchived
    ? "Replace archived package with an active alternative"
    : isDeprecated
    ? "Migrate away from deprecated package"
    : isUnmaintained
    ? "Audit maintenance signals and prepare fallback"
    : base.recommendation;

  return {
    ...base,
    healthScore: hs,
    healthGrade: grade(hs),
    hasLiveData: true,
    newArchitecture: live.newArchitecture ?? base.newArchitecture,
    expoCompatible: live.expoGo != null ? (live.expoGo || base.name.startsWith("expo-")) : base.expoCompatible,
    status: nextStatus,
    recommendation,
    platforms: { ios: live.ios ?? false, android: live.android ?? false, web: live.web ?? false, tvos: live.tvos ?? false, visionos: live.visionos ?? false, windows: live.windows ?? false },
    weekDownloads: live.npm?.weekDownloads,
    stars: live.github?.stats?.stars,
    lastRelease: live.npm?.latestRelease ?? live.github?.stats?.updatedAt,
    npmSize: live.npm?.size,
    rnScore: live.score,
    rnAlternatives: live.alternatives,
    expoGo: live.expoGo,
    isUnmaintained,
    unmaintainedReason: live.unmaintainedReason,
    isDeprecated,
    deprecatedMessage: live.deprecatedMessage,
    isArchived,
    deathRiskScore,
    deathRiskLevel,
  };
};

const summarizeDeathChecker = (items: EnrichedInsight[]) => {
  const archived = items.filter((i) => i.isArchived).length;
  const deprecated = items.filter((i) => i.isDeprecated).length;
  const unmaintained = items.filter((i) => i.isUnmaintained).length;
  const total = items.length || 1;
  const avgRisk = Math.round(
    items.reduce((acc, item) => acc + (item.deathRiskScore ?? 0), 0) / total
  );
  const healthScore = clamp(100 - avgRisk, 0, 100);
  const riskLevel: RiskLevel = avgRisk >= 70 ? "High" : avgRisk >= 35 ? "Medium" : "Low";

  return {
    archived,
    deprecated,
    unmaintained,
    avgRisk,
    healthScore,
    riskLevel,
  };
};

const buildPolicyChecks = (
  analysis: Analysis,
  enriched: EnrichedInsight[],
  death: ReturnType<typeof summarizeDeathChecker>
) => {
  const highRisk = enriched.filter((item) => (item.deathRiskLevel ?? "Low") === "High").length;
  const expoBlockers = analysis.projectType === "Expo"
    ? enriched.filter((item) => item.hasLiveData && item.expoGo === false && item.category === "Dependency").length
    : 0;
  const heavyRuntime = enriched.filter((item) => item.category === "Dependency" && item.bundleImpact === "High").length;

  return [
    {
      label: "Archived or deprecated packages",
      detail: `${death.archived + death.deprecated} detected`,
      status: death.archived + death.deprecated > 0 ? "Fail" : "Pass",
    },
    {
      label: "High death-risk dependencies",
      detail: `${highRisk} high-risk packages`,
      status: highRisk > 0 ? "Fail" : "Pass",
    },
    {
      label: "Expo Go runtime compatibility",
      detail: analysis.projectType === "Expo" ? `${expoBlockers} runtime blockers` : "Not an Expo project",
      status: analysis.projectType !== "Expo" ? "Warn" : expoBlockers > 0 ? "Warn" : "Pass",
    },
    {
      label: "Heavy runtime dependencies",
      detail: `${heavyRuntime} high-impact packages`,
      status: heavyRuntime > 2 ? "Fail" : heavyRuntime > 0 ? "Warn" : "Pass",
    },
    {
      label: "Duplicate functionality",
      detail: `${analysis.duplicates.length} duplicate groups`,
      status: analysis.duplicates.length > 0 ? "Warn" : "Pass",
    },
  ] satisfies { label: string; detail: string; status: PolicyStatus }[];
};

const policyStyle = (status: PolicyStatus) =>
  status === "Pass"
    ? "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200"
    : status === "Warn"
      ? "border-transparent bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200"
      : "border-transparent bg-rose-50 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200";

const buildMigrationRecipes = (analysis: Analysis) =>
  analysis.migrations.map((migration) => ({
    ...migration,
    steps: MIGRATION_NOTES[migration.current] ?? [
      `Install ${migration.alternative} with your package manager.`,
      `Replace imports from ${migration.current}.`,
      "Run the app on iOS, Android, and web where supported.",
    ],
  }));

const buildFixQueue = (analysis: Analysis, enriched: EnrichedInsight[]) => {
  const riskTasks = enriched
    .filter((item) => item.status !== "Healthy" || item.isArchived || item.isDeprecated || item.isUnmaintained)
    .sort((a, b) => (b.deathRiskScore ?? 0) - (a.deathRiskScore ?? 0))
    .map((item) => ({
      id: `risk:${item.name}`,
      title: `Resolve ${item.name}`,
      detail: item.isArchived
        ? "Replace this archived package before the next platform upgrade."
        : item.isDeprecated
          ? "Migrate away from this deprecated package."
          : item.isUnmaintained
            ? "Audit usage and prepare a maintained fallback."
            : "Review package health, compatibility, and release cadence.",
      impact: (item.deathRiskLevel ?? "Medium") as RiskLevel,
    }));

  const migrationTasks = analysis.migrations.map((item) => ({
    id: `migration:${item.current}`,
    title: `Evaluate ${item.alternative}`,
    detail: `Replace ${item.current} where the Expo-native API covers your use case.`,
    impact: "Medium" as RiskLevel,
  }));

  const upgradeTasks = analysis.expoUpgradeNeeded
    ? [{
        id: "upgrade:expo",
        title: `Plan Expo SDK ${analysis.expoInstalledMajor} to ${analysis.latestExpoMajor}`,
        detail: "Run expo-doctor, review blockers, and upgrade one SDK step at a time.",
        impact: "High" as RiskLevel,
      }]
    : [];

  return [...upgradeTasks, ...riskTasks, ...migrationTasks].slice(0, 10);
};

const detectDuplicates = (names: string[]): DuplicateGroup[] => {
  const set = new Set(names);
  return Object.entries(FUNCTIONAL_GROUPS)
    .map(([category, members]) => ({ category, packages: members.filter((m) => set.has(m)) }))
    .filter((g) => g.packages.length >= 2);
};

const analyze = (payload: PackageJson, latestExpoMajor = 56) => {
  const entries: PackageInsight[] = [];
  for (const [n, v] of Object.entries(payload.dependencies ?? {})) entries.push(buildBase(n, v, "Dependency"));
  for (const [n, v] of Object.entries(payload.devDependencies ?? {})) entries.push(buildBase(n, v, "Dev Dependency"));

  const total = entries.length || 1;
  const avgHealth = Math.round(entries.reduce((a, e) => a + e.healthScore, 0) / total);
  const expoCompatPct = Math.round((entries.filter((e) => e.expoCompatible).length / total) * 100);
  const newArchPct = Math.round((entries.filter((e) => e.newArchitecture).length / total) * 100);

  const riskScore = entries.some((e) => e.status === "Deprecated" || e.status === "Archived") ? "High"
    : entries.some((e) => e.status === "Needs Review" || e.status === "Outdated") ? "Medium" : "Low";

  const recommendations = entries.filter((e) => e.recommendation.startsWith("Use "));
  const migrations = recommendations.map((e) => ({ current: e.name, alternative: DEMO_ALTERNATIVES[e.name] ?? e.recommendation }));

  const topHeavy = [...entries].sort((a, b) => impactScore(b.bundleImpact) - impactScore(a.bundleImpact) || b.healthScore - a.healthScore).slice(0, 4);

  const highCt = entries.filter((e) => e.bundleImpact === "High").length;
  const medCt = entries.filter((e) => e.bundleImpact === "Medium").length;
  const apkImpact: BundleImpact = highCt >= 3 ? "High" : highCt >= 1 || medCt >= 3 ? "Medium" : "Low";
  const ipaImpact: BundleImpact = highCt >= 2 ? "High" : highCt >= 1 || medCt >= 4 ? "Medium" : "Low";

  const risks = entries.filter((e) => e.status !== "Healthy").map((e) => ({
    name: e.name, status: e.status,
    detail: e.status === "Deprecated" ? "Marked deprecated in registry." : e.status === "Archived" ? "Repository archived or unmaintained." : e.status === "Needs Review" ? "Limited activity and compatibility signals." : "Update recommended to avoid compatibility drift.",
  }));

  const deps = payload.dependencies ?? {};
  const projectType = detectProject(payload);
  const expoVersionRaw = deps.expo;
  const expoInstalledMajor = majorOf(expoVersionRaw);
  const isExpoLatest = projectType === "Expo" && expoInstalledMajor !== null && expoInstalledMajor >= latestExpoMajor;
  const expoUpgradeNeeded = projectType === "Expo" && expoInstalledMajor !== null && expoInstalledMajor < latestExpoMajor;
  const rnVersionRaw = deps["react-native"];
  const duplicates = detectDuplicates(entries.map((e) => e.name));

  return { entries, depCount: Object.keys(payload.dependencies ?? {}).length, devDepCount: Object.keys(payload.devDependencies ?? {}).length, avgHealth, expoCompatPct, newArchPct, riskScore, recommendations, migrations, topHeavy, apkImpact, ipaImpact, risks, projectType, expoVersionRaw, expoInstalledMajor, latestExpoMajor, isExpoLatest, expoUpgradeNeeded, rnVersionRaw, duplicates };
};

type Analysis = ReturnType<typeof analyze>;

const toMarkdown = (a: Analysis, enriched: EnrichedInsight[]) => {
  const death = summarizeDeathChecker(enriched);
  const lines = [
    "# Package Intelligence Report",
    "",
    `> Generated: ${new Date().toLocaleString()}`,
    "",
    "## Project Overview",
    "",
    "| Metric | Value |",
    "|--------|-------|",
    `| Dependencies | ${a.depCount} |`,
    `| Dev Dependencies | ${a.devDepCount} |`,
    `| Health Score | ${a.avgHealth}/100 |`,
    `| Risk Score | ${a.riskScore} |`,
    `| Dependency Death Risk | ${death.avgRisk}/100 (${death.riskLevel}) |`,
    `| Dependency Health Report | ${death.healthScore}/100 |`,
    `| Expo Compatibility | ${a.expoCompatPct}% |`,
    `| New Architecture | ${a.newArchPct}% |`,
    `| Project Type | ${a.projectType} |`,
    "",
  ];
  lines.push(
    "## Dependency Death Checker",
    "",
    `- Archived packages: **${death.archived}**`,
    `- Deprecated packages: **${death.deprecated}**`,
    `- Unmaintained packages: **${death.unmaintained}**`,
    `- Risk score: **${death.avgRisk}/100 (${death.riskLevel})**`,
    ""
  );
  if (a.migrations.length) {
    lines.push("## Expo Migration Opportunities", "");
    a.migrations.forEach((m) => lines.push(`- **${m.current}** → \`${m.alternative}\``));
    lines.push("");
  }
  if (a.duplicates.length) {
    lines.push("## Duplicate Groups", "");
    a.duplicates.forEach((g) => lines.push(`**${g.category}:** ${g.packages.join(", ")}`));
    lines.push("");
  }
  if (a.risks.length) {
    lines.push("## Risk Detections", "");
    a.risks.forEach((r) => lines.push(`- \`${r.name}\` — **${r.status}**: ${r.detail}`));
    lines.push("");
  }
  lines.push("## Package Analysis", "", "| Package | Version | Health | New Arch | Expo Go | Bundle | Status | Downloads |", "|---------|---------|--------|----------|---------|--------|--------|-----------|");
  enriched.forEach((p) => lines.push(`| ${p.name} | ${p.version} | ${p.healthScore} (${p.healthGrade}) | ${p.newArchitecture ? "✓" : "✗"} | ${p.expoGo ? "✓" : "—"} | ${p.bundleImpact} | ${p.status} | ${formatDownloads(p.weekDownloads)} |`));
  return lines.join("\n");
};

// ─── Deep Dive Slide Panel ────────────────────────────────────────────────────

function DeepDivePanel({ pkg, onClose }: { pkg: EnrichedInsight | null; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const open = pkg !== null;

  return (
    <>
      <div className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} onClick={onClose} aria-hidden="true" />
      <div className={`fixed right-0 top-0 bottom-0 z-50 flex w-full max-w-md flex-col overflow-y-auto bg-card shadow-2xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`} role="dialog" aria-label={pkg ? `Details for ${pkg.name}` : "Package details"}>
        {pkg && (
          <>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/50 bg-card/90 px-5 py-4 backdrop-blur-xl">
              <div>
                <p className="font-semibold text-foreground">{pkg.name}</p>
                <p className="text-xs text-muted-foreground">{pkg.version} · {pkg.category}</p>
              </div>
              <button onClick={onClose} className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition" aria-label="Close panel"><X size={18} /></button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-muted px-4 py-3">
                  <p className="text-xs font-medium text-muted-foreground">Health Score</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{pkg.healthScore}<span className="ml-1 text-sm text-muted-foreground">({pkg.healthGrade})</span></p>
                </div>
                <div className="rounded-2xl bg-muted px-4 py-3">
                  <p className="text-xs font-medium text-muted-foreground">Status</p>
                  <div className="mt-2"><Badge className={STATUS_STYLES[pkg.status]}>{pkg.status}</Badge></div>
                </div>
              </div>

              {pkg.hasLiveData && (
                <div className="rounded-2xl bg-muted p-4 space-y-3">
                  <p className="text-xs font-medium text-brand">Live · React Native Directory</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><p className="text-xs text-muted-foreground">Weekly Downloads</p><p className="font-semibold text-foreground">{formatDownloads(pkg.weekDownloads)}</p></div>
                    <div><p className="text-xs text-muted-foreground">GitHub Stars</p><p className="flex items-center gap-1 font-semibold text-foreground"><Star size={12} className="text-amber-500" />{pkg.stars?.toLocaleString() ?? "—"}</p></div>
                    <div><p className="text-xs text-muted-foreground">Last Release</p><p className="font-semibold text-foreground">{formatRelativeDate(pkg.lastRelease)}</p></div>
                    <div><p className="text-xs text-muted-foreground">npm Size</p><p className="font-semibold text-foreground">{formatBytes(pkg.npmSize)}</p></div>
                    {pkg.rnScore !== undefined && <div><p className="text-xs text-muted-foreground">RN Directory Score</p><p className="font-semibold text-foreground">{Math.round(pkg.rnScore * 100)}/100</p></div>}
                    {pkg.isUnmaintained && <div className="col-span-2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"><AlertTriangle size={14} /><span className="text-xs font-medium">Marked unmaintained</span></div>}
                    {pkg.isArchived && <div className="col-span-2 flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300"><AlertTriangle size={14} /><span className="text-xs font-medium">Repository is archived</span></div>}
                    {pkg.isDeprecated && <div className="col-span-2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"><AlertTriangle size={14} /><span className="text-xs font-medium">Deprecated on npm{pkg.deprecatedMessage ? `: ${pkg.deprecatedMessage}` : ""}</span></div>}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">Compatibility</p>
                <div className="grid grid-cols-3 gap-2">
                  {[{ label: "New Arch", val: pkg.newArchitecture }, { label: "Expo Compat", val: pkg.expoCompatible }, { label: "Expo Go", val: pkg.expoGo }].map(({ label, val }) => (
                    <div key={label} className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-2 text-xs font-medium ${val ? "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200" : "border-border/60 bg-muted/40 text-muted-foreground/60"}`}>
                      {label}<span>{val ? "✓" : val === undefined ? "—" : "✗"}</span>
                    </div>
                  ))}
                </div>
              </div>

              {pkg.platforms && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-foreground">Platform Support</p>
                  <div className="flex flex-wrap gap-2">
                    {(["iOS", "Android", "Web", "tvOS", "visionOS"] as const).map((label) => {
                      const key = label.toLowerCase().replace(/os$/, "os") as keyof typeof pkg.platforms;
                      const val = pkg.platforms![key as keyof typeof pkg.platforms];
                      return (
                        <div key={label} className={`flex flex-col items-center gap-1 rounded-2xl border px-3 py-2 text-xs font-medium ${val ? "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200" : "border-border/60 bg-muted/40 text-muted-foreground/60"}`}>
                          {label}<span>{val ? "✓" : "—"}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-2xl bg-muted px-4 py-3">
                <span className="text-sm font-medium text-foreground">Bundle Impact</span>
                <Badge className={IMPACT_STYLES[pkg.bundleImpact]}>{pkg.bundleImpact}</Badge>
              </div>

              {pkg.rnAlternatives && pkg.rnAlternatives.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-foreground">Alternatives (RN Directory)</p>
                  {pkg.rnAlternatives.map((alt) => (
                    <div key={alt} className="flex items-center justify-between rounded-2xl bg-muted px-3 py-2 text-sm">
                      <span className="text-brand font-medium">{alt}</span><ChevronRight size={14} className="text-muted-foreground" />
                    </div>
                  ))}
                </div>
              )}

              {pkg.recommendation !== "—" && (
                <div className="rounded-2xl bg-muted px-4 py-3">
                  <p className="text-xs font-medium text-muted-foreground">Recommendation</p>
                  <p className="mt-1 text-sm font-medium text-foreground">{pkg.recommendation}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <a href={`https://www.npmjs.com/package/${pkg.name}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-brand hover:underline">
                  <ExternalLink size={14} /> View on npm
                </a>
                <a href={`https://reactnative.directory/?search=${encodeURIComponent(pkg.name)}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-brand hover:underline">
                  <ExternalLink size={14} /> View on RN Directory
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}

// ─── Compare Modal helpers ──────────────────────────────────────────────────────

function betterNum(av?: number, bv?: number, hi = true): Better {
  if (av === undefined || bv === undefined) return "none";
  if (av === bv) return "equal";
  return (hi ? av > bv : av < bv) ? "a" : "b";
}

// ─── SortHead ─────────────────────────────────────────────────────────────────

function SortHead({
  col,
  label,
  sortCol,
  setSortCol,
}: {
  col: keyof EnrichedInsight;
  label: string;
  sortCol: { col: keyof EnrichedInsight; asc: boolean } | null;
  setSortCol: React.Dispatch<React.SetStateAction<{ col: keyof EnrichedInsight; asc: boolean } | null>>;
}) {
  return (
    <TableHead
      className="cursor-pointer select-none whitespace-nowrap hover:text-foreground transition-colors"
      onClick={() => setSortCol((p) => p?.col === col ? { col, asc: !p.asc } : { col, asc: true })}
    >
      {label}{sortCol?.col === col ? (sortCol.asc ? " ↑" : " ↓") : ""}
    </TableHead>
  );
}

function CompareRow({ label, va, vb, better }: { label: string; va: React.ReactNode; vb: React.ReactNode; better?: Better }) {
  return (
    <tr className="border-b border-border/50">
      <td className="py-2.5 pr-4 text-xs font-medium text-muted-foreground whitespace-nowrap">{label}</td>
      <td className={`py-2.5 px-3 text-sm text-center font-medium ${better === "a" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>{va}</td>
      <td className={`py-2.5 px-3 text-sm text-center font-medium ${better === "b" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>{vb}</td>
    </tr>
  );
}

// ─── Platform icons (inline SVG brand marks) ──────────────────────────────────

const AppleIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.52 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11"/>
  </svg>
);

const AndroidIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M17.523 15.341A5.5 5.5 0 0 0 20 10.5a5.5 5.5 0 0 0-5.5-5.5 5.5 5.5 0 0 0-5.5 5.5 5.5 5.5 0 0 0 2.477 4.841L10 20h4l-.477-4.659ZM12 7a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm4 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/>
    <path d="M7.5 9a.5.5 0 0 0-.5.5v3a.5.5 0 0 0 1 0v-3a.5.5 0 0 0-.5-.5Zm9 0a.5.5 0 0 0-.5.5v3a.5.5 0 0 0 1 0v-3a.5.5 0 0 0-.5-.5Z"/>
    <path d="M8.5 3.5 7 2M15.5 3.5 17 2"/>
    <circle cx="8.5" cy="3.5" r=".5"/><circle cx="15.5" cy="3.5" r=".5"/>
  </svg>
);

const WindowsIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M3 5.557 9.938 4.5v6.451H3V5.557ZM10.938 4.353 21 2.833V10.95h-10.062V4.353ZM3 11.969h6.938V18.5L3 17.443V11.97ZM10.938 12.087H21v8.083l-10.062-1.447V12.087Z"/>
  </svg>
);

// ─── Platform Dot ─────────────────────────────────────────────────────────────

const PLATFORM_COLORS: Record<string, string> = {
  iOS:       "bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
  Android:   "bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400",
  Web:       "bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400",
  tvOS:      "bg-purple-100 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400",
  visionOS:  "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400",
  Windows:   "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-400",
  "Expo Go": "bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400",
};

function PlatformDot({ v, label }: { v?: boolean; label?: string }) {
  const color = label && PLATFORM_COLORS[label] ? PLATFORM_COLORS[label] : "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400";
  return (
    <td className="py-2.5 px-4 text-center" title={label}>
      {v
        ? <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${color}`}>✓</span>
        : <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-muted/50 text-muted-foreground/30 text-xs">✗</span>
      }
    </td>
  );
}

// ─── Compare Modal ─────────────────────────────────────────────────────────────

function CompareModal({ pkgs, onClose }: { pkgs: [EnrichedInsight, EnrichedInsight]; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const [a, b] = pkgs;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl overflow-y-auto max-h-[90vh] rounded-[32px] bg-card shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-border/50 bg-card/90 px-6 py-4 backdrop-blur-xl">
          <h3 className="font-semibold text-foreground">Package Comparison</h3>
          <button onClick={onClose} className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="p-6 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50">
                <th className="pb-3 text-left text-xs font-medium text-muted-foreground">Metric</th>
                <th className="pb-3 px-3 text-center text-sm font-semibold text-foreground">{a.name}</th>
                <th className="pb-3 px-3 text-center text-sm font-semibold text-foreground">{b.name}</th>
              </tr>
            </thead>
            <tbody>
              <CompareRow label="Health Score" va={`${a.healthScore} (${a.healthGrade})`} vb={`${b.healthScore} (${b.healthGrade})`} better={betterNum(a.healthScore, b.healthScore)} />
              <CompareRow label="Status" va={<Badge className={STATUS_STYLES[a.status]}>{a.status}</Badge>} vb={<Badge className={STATUS_STYLES[b.status]}>{b.status}</Badge>} />
              <CompareRow label="New Architecture" va={a.newArchitecture ? "✓" : "✗"} vb={b.newArchitecture ? "✓" : "✗"} better={a.newArchitecture === b.newArchitecture ? "equal" : a.newArchitecture ? "a" : "b"} />
              <CompareRow label="Expo Go" va={a.expoGo != null ? (a.expoGo ? "✓" : "✗") : "—"} vb={b.expoGo != null ? (b.expoGo ? "✓" : "✗") : "—"} />
              <CompareRow label="Bundle Impact" va={<Badge className={IMPACT_STYLES[a.bundleImpact]}>{a.bundleImpact}</Badge>} vb={<Badge className={IMPACT_STYLES[b.bundleImpact]}>{b.bundleImpact}</Badge>} better={betterNum(impactScore(a.bundleImpact), impactScore(b.bundleImpact), false)} />
              <CompareRow label="npm Size" va={formatBytes(a.npmSize)} vb={formatBytes(b.npmSize)} better={a.npmSize && b.npmSize ? betterNum(a.npmSize, b.npmSize, false) : "none"} />
              <CompareRow label="Downloads/wk" va={formatDownloads(a.weekDownloads)} vb={formatDownloads(b.weekDownloads)} better={betterNum(a.weekDownloads, b.weekDownloads)} />
              <CompareRow label="GitHub Stars" va={a.stars?.toLocaleString() ?? "—"} vb={b.stars?.toLocaleString() ?? "—"} better={betterNum(a.stars, b.stars)} />
              <CompareRow label="Last Release" va={formatRelativeDate(a.lastRelease)} vb={formatRelativeDate(b.lastRelease)} />
              {(a.platforms || b.platforms) && (
                <CompareRow label="Platforms"
                  va={a.platforms ? Object.entries(a.platforms).filter(([, v]) => v).map(([k]) => k).join(", ") || "—" : "—"}
                  vb={b.platforms ? Object.entries(b.platforms).filter(([, v]) => v).map(([k]) => k).join(", ") || "—" : "—"}
                />
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function PackageAnalyzer() {
  const [inputValue, setInputValue] = useState("");
  const [lockValue, setLockValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lockError, setLockError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [latestExpo, setLatestExpo] = useState(56);
  const [githubUrl, setGithubUrl] = useState("");
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);
  const [githubImport, setGithubImport] = useState<GitHubImportResponse | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lockRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [liveMap, setLiveMap] = useState<Record<string, RNDirData>>({});
  const [loadingLive, setLoadingLive] = useState(false);
  const [latestRn, setLatestRn] = useState("0.78.0");

  const [selectedPkg, setSelectedPkg] = useState<EnrichedInsight | null>(null);
  const [compareSet, setCompareSet] = useState<Set<string>>(new Set());
  const [showCompare, setShowCompare] = useState(false);
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<{ col: keyof EnrichedInsight; asc: boolean } | null>(null);
  const [tableTab, setTableTab] = useState("all");
  const [copied, setCopied] = useState(false);
  const [copiedBadge, setCopiedBadge] = useState(false);
  const [completedFixes, setCompletedFixes] = useState<Set<string>>(new Set());
  const [resolvedVers, setResolvedVers] = useState<Record<string, string>>({});
  const [surviveName, setSurviveName] = useState("");
  const [surviveLoading, setSurviveLoading] = useState(false);
  const [surviveError, setSurviveError] = useState<string | null>(null);
  const [surviveReport, setSurviveReport] = useState<SurviveReport | null>(null);

  // Fetch latest expo version
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("https://registry.npmjs.org/expo/latest", { signal: ctrl.signal })
      .then((r) => r.ok ? r.json() : null)
      .then((d: { version?: string } | null) => { const m = majorOf(d?.version); if (m) setLatestExpo(m); })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  // Fetch latest React Native version
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("https://registry.npmjs.org/react-native/latest", { signal: ctrl.signal })
      .then((r) => r.ok ? r.json() : null)
      .then((d: { version?: string } | null) => { if (d?.version) setLatestRn(d.version); })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  // Re-analyze when expo version updates
  useEffect(() => {
    if (!analysis || !inputValue) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setAnalysis(analyze(parseJson(inputValue), latestExpo)); } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestExpo]);

  // Fetch live data when analysis changes
  useEffect(() => {
    if (!analysis) return;
    const names = analysis.entries.map((e) => e.name);
    if (!names.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingLive(true);
    setLiveMap({});
    fetchRNDirectoryData(names).then(setLiveMap).catch(() => {}).finally(() => setLoadingLive(false));
  }, [analysis]);

  // Load from URL hash on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const m = /^#q=(.+)/.exec(window.location.hash);
    if (!m) return;
    try {
      const dec = decodeURIComponent(escape(atob(m[1])));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInputValue(dec);
      setAnalysis(analyze(parseJson(dec), latestExpo));
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doAnalyze = useCallback((raw: string) => {
    try {
      const parsed = parseJson(raw);
      setAnalysis(analyze(parsed, latestExpo));
      setError(null);
      setCompareSet(new Set());
      setCompletedFixes(new Set());
      setSearch("");
    } catch {
      setError("Invalid JSON — please check your package.json formatting.");
    }
  }, [latestExpo]);

  const handleFile = async (file: File) => {
    const text = await file.text();
    setInputValue(text);
    doAnalyze(text);
  };

  const handleLock = (raw: string) => {
    const resolved = parseLock(raw);
    if (!Object.keys(resolved).length) setLockError("Could not parse lock file. Only package-lock.json (v2/v3) is supported.");
    else { setResolvedVers(resolved); setLockError(null); }
  };

  const importFromGitHub = async () => {
    const repo = githubUrl.trim();
    if (!repo) {
      setGithubError("Enter a GitHub repository URL.");
      return;
    }

    setGithubLoading(true);
    setGithubError(null);
    setGithubImport(null);

    try {
      const response = await fetch(`/api/import-github?repo=${encodeURIComponent(repo)}`);
      const data = (await response.json()) as GitHubImportResponse | { error?: string };

      if (!response.ok) {
        setGithubError("error" in data && data.error ? data.error : "Could not import this repository.");
        return;
      }

      const imported = data as GitHubImportResponse;
      setGithubImport(imported);
      setInputValue(imported.packageJson.content);
      doAnalyze(imported.packageJson.content);

      if (imported.lockfile?.path === "package-lock.json") {
        setLockValue(imported.lockfile.content);
        handleLock(imported.lockfile.content);
      } else if (imported.lockfile) {
        setLockValue(imported.lockfile.content);
        setLockError(`${imported.lockfile.path} imported. Resolved-version parsing currently supports package-lock.json.`);
      } else {
        setLockValue("");
        setResolvedVers({});
        setLockError(null);
      }
    } catch {
      setGithubError("Failed to import from GitHub.");
    } finally {
      setGithubLoading(false);
    }
  };

  const checkSurvivability = useCallback(async () => {
    const name = surviveName.trim();
    if (!name) {
      setSurviveError("Enter an npm package name.");
      setSurviveReport(null);
      return;
    }

    setSurviveLoading(true);
    setSurviveError(null);

    try {
      const response = await fetch(`/api/survive?package=${encodeURIComponent(name)}`);
      const data = (await response.json()) as SurviveReport | { error?: string };

      if (!response.ok) {
        setSurviveReport(null);
        const message =
          typeof data === "object" && data !== null && "error" in data
            ? data.error
            : undefined;
        setSurviveError(message ?? "Could not analyze this package.");
        return;
      }

      setSurviveReport(data as SurviveReport);
    } catch {
      setSurviveReport(null);
      setSurviveError("Failed to fetch survivability report.");
    } finally {
      setSurviveLoading(false);
    }
  }, [surviveName]);

  const enriched = useMemo<EnrichedInsight[]>(() => {
    if (!analysis) return [];
    return analysis.entries.map((e) => enrich(e, liveMap[e.name]));
  }, [analysis, liveMap]);

  const filtered = useMemo(() => {
    let list = enriched;
    if (tableTab === "deps") list = list.filter((e) => e.category === "Dependency");
    else if (tableTab === "devDeps") list = list.filter((e) => e.category === "Dev Dependency");
    else if (tableTab === "issues") list = list.filter((e) => e.status !== "Healthy");
    if (search) list = list.filter((e) => e.name.toLowerCase().includes(search.toLowerCase()));
    if (sortCol) {
      list = [...list].sort((a, b) => {
        const av = a[sortCol.col], bv = b[sortCol.col];
        if (av === undefined || bv === undefined) return 0;
        const c = av < bv ? -1 : av > bv ? 1 : 0;
        return sortCol.asc ? c : -c;
      });
    }
    return list;
  }, [enriched, tableTab, search, sortCol]);

  const topBySize = useMemo(() => [...enriched].filter((e) => (e.npmSize ?? 0) > 0).sort((a, b) => (b.npmSize ?? 0) - (a.npmSize ?? 0)).slice(0, 8), [enriched]);
  const topByDl = useMemo(() => [...enriched].filter((e) => (e.weekDownloads ?? 0) > 0).sort((a, b) => (b.weekDownloads ?? 0) - (a.weekDownloads ?? 0)).slice(0, 8), [enriched]);
  const platformPkgs = useMemo(() => enriched.filter((e) => e.platforms), [enriched]);
  const deathChecker = useMemo(() => summarizeDeathChecker(enriched), [enriched]);
  const policyChecks = useMemo(
    () => analysis ? buildPolicyChecks(analysis, enriched, deathChecker) : [],
    [analysis, deathChecker, enriched]
  );
  const migrationRecipes = useMemo(
    () => analysis ? buildMigrationRecipes(analysis) : [],
    [analysis]
  );
  const upgradeBlockers = useMemo(
    () => enriched
      .filter((item) => item.status !== "Healthy" || item.newArchitecture === false || item.isArchived || item.isDeprecated)
      .sort((a, b) => (b.deathRiskScore ?? 0) - (a.deathRiskScore ?? 0))
      .slice(0, 6),
    [enriched]
  );
  const fixQueue = useMemo(
    () => analysis ? buildFixQueue(analysis, enriched) : [],
    [analysis, enriched]
  );

  const compareItems = useMemo((): [EnrichedInsight, EnrichedInsight] | null => {
    const [n1, n2] = Array.from(compareSet);
    if (!n2) return null;
    const a = enriched.find((e) => e.name === n1);
    const b = enriched.find((e) => e.name === n2);
    return a && b ? [a, b] : null;
  }, [compareSet, enriched]);

  const toggleCompare = (name: string) => {
    setCompareSet((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else if (next.size < 2) next.add(name);
      return next;
    });
  };

  const toggleFix = (id: string) => {
    setCompletedFixes((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exportMd = () => {
    if (!analysis) return;
    const blob = new Blob([toMarkdown(analysis, enriched)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "package-intelligence-report.md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const share = () => {
    try {
      const enc = btoa(unescape(encodeURIComponent(inputValue)));
      const url = `${window.location.origin}/report#q=${enc}`;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        }).catch(() => fallbackCopy(url));
      } else {
        fallbackCopy(url);
      }
    } catch { /* ignore */ }
  };

  const copyBadge = () => {
    if (!analysis) return;
    const enc = btoa(unescape(encodeURIComponent(inputValue)));
    const reportUrl = `${window.location.origin}/report#q=${enc}`;
    const badge = `[![Package Health](https://img.shields.io/badge/package%20health-${encodeURIComponent(grade(analysis.avgHealth))}-${badgeColor(analysis.avgHealth)})](${reportUrl})`;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(badge).catch(() => {
        const ta = document.createElement("textarea");
        ta.value = badge;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      });
    } else {
      const ta = document.createElement("textarea");
      ta.value = badge;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedBadge(true);
    setTimeout(() => setCopiedBadge(false), 2500);
  };

  const fallbackCopy = (text: string) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand("copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* ignore */ }
    document.body.removeChild(ta);
  };

  const hasResolved = Object.keys(resolvedVers).length > 0;
  const hasSize = topBySize.length > 0;
  const hasDl = topByDl.length > 0;
  const hasPlatform = platformPkgs.length > 0;

  const [section, setSection] = useState<SectionKey>("fix");
  const [selectedFix, setSelectedFix] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const loadSample = () => {
    setInputValue(SAMPLE_PACKAGE_JSON);
    doAnalyze(SAMPLE_PACKAGE_JSON);
  };

  const blocking = useMemo(
    () => enriched.filter((e) => e.isArchived || e.isDeprecated || (e.deathRiskLevel ?? "Low") === "High"),
    [enriched]
  );
  const blockingNames = useMemo(() => new Set(blocking.map((e) => e.name)), [blocking]);
  const reviewCount = enriched.filter((e) => e.status !== "Healthy" && !blockingNames.has(e.name)).length;
  const healthyCount = Math.max(0, enriched.length - blocking.length - reviewCount);
  const newArchReady = enriched.filter((e) => e.newArchitecture).length;
  const totalSize = enriched.reduce((sum, e) => sum + (e.npmSize ?? 0), 0);
  const highRisk = useMemo(
    () => enriched
      .filter((item) => (item.deathRiskLevel ?? "Low") === "High")
      .sort((a, b) => (b.deathRiskScore ?? 0) - (a.deathRiskScore ?? 0))
      .slice(0, 5),
    [enriched]
  );

  const activeFix = fixQueue.find((f) => f.id === selectedFix) ?? fixQueue[0] ?? null;
  const fixDetail = useMemo(() => {
    if (!activeFix || !analysis) return null;
    const [kind, ...rest] = activeFix.id.split(":");
    const key = rest.join(":");
    if (kind === "upgrade") {
      return {
        name: "expo",
        pkg: enriched.find((e) => e.name === "expo") ?? null,
        commandLabel: "Upgrade with",
        command: `npx expo install expo@~${analysis.latestExpoMajor}.0.0`,
        steps: [
          "Upgrade one SDK version at a time.",
          "Run `npx expo-doctor` to check compatibility.",
          "Follow the official upgrade guide for each step.",
        ],
      };
    }
    const pkg = enriched.find((e) => e.name === key) ?? null;
    const alt = DEMO_ALTERNATIVES[key];
    return {
      name: key,
      pkg,
      commandLabel: "Suggested alternative",
      command: alt ? `npx expo install ${alt}` : null,
      steps: MIGRATION_NOTES[key] ?? (alt
        ? [
            `Install ${alt} with your package manager.`,
            `Replace imports from ${key}.`,
            "Run the app on iOS, Android, and web where supported.",
          ]
        : [
            pkg && pkg.recommendation !== "—" ? `${pkg.recommendation}.` : "Review how this package is used in the app.",
            "Check the repository for a maintained fork or successor.",
            "Run the app on each platform after the change.",
          ]),
    };
  }, [activeFix, analysis, enriched]);

  const copyCommand = (text: string) => {
    if (navigator.clipboard && window.isSecureContext) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const openReport = () => reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const verdict = !analysis
    ? null
    : blocking.length > 0
      ? { lead: `${blocking.length} ${blocking.length === 1 ? "package blocks" : "packages block"}`, accent: "your upgrade." }
      : reviewCount > 0
        ? { lead: `${reviewCount} ${reviewCount === 1 ? "package needs" : "packages need"}`, accent: "a closer look." }
        : { lead: "Your dependencies", accent: "look healthy." };

  const scoreLabel = !analysis ? "" : analysis.avgHealth >= 80 ? "Healthy" : analysis.avgHealth >= 60 ? "Needs work" : "At risk";

  const sections: { key: SectionKey; label: string; count?: number }[] = [
    { key: "fix", label: "Fix queue", count: fixQueue.length },
    { key: "packages", label: "Packages", count: enriched.length },
    { key: "upgrade", label: "Upgrade path" },
    { key: "expo", label: "Expo migration", count: analysis?.migrations.length },
    { key: "risk", label: "Risk", count: analysis?.risks.length },
    { key: "bundle", label: "Bundle" },
    { key: "platforms", label: "Platforms" },
    { key: "policy", label: "PR policy" },
  ];

  return (
    <section id="analyzer" className="mx-auto max-w-6xl scroll-mt-28">

      {/* Input card */}
      <Tabs defaultValue="paste" className="glass mx-auto max-w-[1040px] gap-0 rounded-[32px] p-3 sm:p-4">
        <div className="flex justify-center pb-4 pt-1">
          <TabsList className="max-w-full justify-start [scrollbar-width:none]">
            <TabsTrigger value="paste">Paste JSON</TabsTrigger>
            <TabsTrigger value="upload">Upload file</TabsTrigger>
            <TabsTrigger value="github">GitHub repo</TabsTrigger>
            <TabsTrigger value="lockfile">Lock file</TabsTrigger>
          </TabsList>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <TabsContent value="paste" className="flex h-full flex-col gap-3.5 rounded-[22px] bg-[#121114] p-5 text-[#e9e9ee]">
              <div className="flex items-center justify-between text-[13px] text-[#a3a3ad]">
                <label htmlFor="package-json-input" className="font-mono">package.json</label>
                <span aria-hidden="true" className="flex gap-1.5">
                  <span className="size-[9px] rounded-full bg-[#3a3a42]" />
                  <span className="size-[9px] rounded-full bg-[#3a3a42]" />
                  <span className="size-[9px] rounded-full bg-[#3a3a42]" />
                </span>
              </div>
              <textarea
                id="package-json-input"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={'{\n  "dependencies": {\n    "expo": "~52.0.0"\n  }\n}'}
                spellCheck={false}
                className="min-h-[280px] flex-1 resize-y bg-transparent font-mono text-[13px] leading-[1.85] text-[#e9e9ee] outline-none placeholder:text-[#6a6a74]"
              />
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => doAnalyze(inputValue)}
                  className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-white px-5 font-medium text-[#121114] transition hover:bg-white/90"
                >
                  Analyze dependencies <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={loadSample}
                  className="min-h-[50px] rounded-[14px] bg-white/10 px-5 font-medium text-white transition hover:bg-white/15"
                >
                  Load sample
                </button>
              </div>
            </TabsContent>

            <TabsContent value="upload" className={PANE}>
              <div
                className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-6 py-12 text-center transition ${isDragging ? "border-brand bg-brand/10" : "border-input bg-muted"}`}
                role="button" tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files?.[0]; if (f) void handleFile(f); }}
              >
                <Upload size={22} className="text-brand" aria-hidden="true" />
                <p className="mt-2 font-semibold text-foreground">Drop your package.json here</p>
                <p className="text-sm text-muted-foreground">or browse for the file</p>
                <Input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); }} />
              </div>
              <Button variant="outline" onClick={loadSample}>Load sample package.json</Button>
            </TabsContent>

            <TabsContent value="github" className={PANE}>
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-foreground">Import from GitHub</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Reads package.json from the repository and loads package-lock.json when it exists.
                </p>
              </div>
              <Input
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void importFromGitHub(); }}
                placeholder="https://github.com/owner/repo"
                aria-label="GitHub repository URL"
              />
              <Button className="self-start" onClick={() => void importFromGitHub()} disabled={githubLoading}>
                {githubLoading ? "Importing…" : "Import repository"}
              </Button>
              {githubError && <p className="text-sm text-rose-600 dark:text-rose-300">{githubError}</p>}
              {githubImport && (
                <div className={ROW}>
                  <p className="font-semibold text-foreground">Imported {githubImport.owner}/{githubImport.repo}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Ref: {githubImport.branch} · {githubImport.packageJson.path}
                    {githubImport.lockfile ? ` · ${githubImport.lockfile.path}` : " · no lockfile found"}
                  </p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="lockfile" className={PANE}>
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-foreground">Add a lock file</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Paste <code className="font-mono">package-lock.json</code> (npm v7+) to see resolved versions next to declared ones.
                </p>
              </div>
              <Textarea value={lockValue} onChange={(e) => setLockValue(e.target.value)} placeholder="Paste package-lock.json here…" rows={8} className="max-h-64 flex-1 font-mono text-xs" aria-label="package-lock.json contents" />
              <div className="flex flex-wrap items-center gap-2.5">
                <Button onClick={() => handleLock(lockValue)} disabled={!lockValue.trim()}>Parse lock file</Button>
                <Button variant="outline" onClick={() => lockRef.current?.click()}>Browse</Button>
                <Input ref={lockRef} type="file" accept="application/json,.lock" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; void f.text().then((t) => { setLockValue(t); handleLock(t); }); }} />
              </div>
              {lockError && <p className="text-sm text-rose-600 dark:text-rose-300">{lockError}</p>}
              {hasResolved && <p className="text-sm text-emerald-700 dark:text-emerald-300">Loaded {Object.keys(resolvedVers).length} resolved versions.</p>}
            </TabsContent>
          </div>

          {/* Live preview */}
          <div className="flex min-h-[380px] min-w-0 flex-col gap-4 rounded-[22px] bg-card p-5 ring-1 ring-foreground/[0.06] sm:p-6">
            {!analysis || !verdict ? (
              <>
                <p className="eyebrow">Your report</p>
                <div>
                  <h3 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">Results show up here</h3>
                  <p className="mt-2 text-muted-foreground">
                    Paste a package.json, or load the sample project to see a full report.
                  </p>
                </div>
                <ul className="flex flex-col gap-2 text-sm text-foreground">
                  {["Health score and risk level", "Archived, deprecated, and unmaintained packages", "Expo replacements with migration steps", "New Architecture and platform support"].map((line) => (
                    <li key={line} className={`${ROW} flex items-center gap-3`}>
                      <Check size={15} className="shrink-0 text-brand" aria-hidden="true" />{line}
                    </li>
                  ))}
                </ul>
                <Button variant="outline" className="mt-auto self-start" onClick={loadSample}>Load sample project</Button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-4">
                  <ScoreRing score={analysis.avgHealth} size={64} />
                  <div className="min-w-0">
                    <p className="text-[19px] font-semibold leading-tight tracking-[-0.02em] text-foreground">{verdict.lead} {verdict.accent}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {enriched.length} dependencies checked
                      {loadingLive && <span className="ml-2 animate-pulse text-brand">Fetching live data…</span>}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {fixQueue.slice(0, 3).map((item) => (
                    <div key={item.id} className={`${ROW} flex items-center gap-3`}>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{item.title}</span>
                      <Badge className={RISK_LEVEL_STYLES[item.impact]}>{item.impact}</Badge>
                    </div>
                  ))}
                  {fixQueue.length === 0 && <p className={`${ROW} text-sm text-muted-foreground`}>No fixes queued. This project looks calm.</p>}
                </div>
                <button type="button" onClick={openReport} className="mt-auto flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-brand hover:underline">
                  Open the full report <ArrowRight size={15} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
        {error && <p className="px-2 pt-3 text-sm text-rose-600 dark:text-rose-300">{error}</p>}
      </Tabs>

      {/* Report */}
      {analysis && verdict && (
        <div ref={reportRef} id="report" className="scroll-mt-28 pt-24">
          <div className="flex flex-wrap items-center gap-x-14 gap-y-10">
            <div className="min-w-0 flex-[999_1_480px]">
              <p className="eyebrow">Health report</p>
              <h2 className="display mt-4 text-[clamp(2.75rem,5.8vw,4.75rem)] text-foreground">
                {verdict.lead}
                <br />
                <span className="text-gradient">{verdict.accent}</span>
              </h2>
              <p className="mt-6 max-w-lg text-lg text-muted-foreground">
                {analysis.projectType === "Unknown" ? "Project type not detected" : `${analysis.projectType} project`}
                {analysis.expoUpgradeNeeded ? `, Expo SDK ${analysis.expoInstalledMajor} to ${analysis.latestExpoMajor}` : ""}
                . {analysis.depCount} dependencies and {analysis.devDepCount} dev dependencies checked.
              </p>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <Button onClick={share}>
                  {copied ? <><Check size={15} />Link copied</> : <><Share2 size={15} />Share report</>}
                </Button>
                <Button variant="outline" onClick={exportMd}><Download size={15} />Export Markdown</Button>
              </div>
            </div>

            <div className="glass flex min-w-0 flex-[1_1_340px] flex-col gap-5 rounded-[32px] p-7">
              <div className="flex items-center gap-5">
                <ScoreRing score={analysis.avgHealth} />
                <div>
                  <p className="text-sm text-muted-foreground">Health score</p>
                  <p className="text-[22px] font-semibold tracking-[-0.02em] text-foreground">{scoreLabel}</p>
                  <p className="text-sm text-muted-foreground">Grade {grade(analysis.avgHealth)} · {enriched.length} packages</p>
                </div>
              </div>
              <div className="flex flex-col gap-2.5">
                <div role="img" aria-label={`${blocking.length} blocking, ${reviewCount} to review, ${healthyCount} healthy`} className="flex h-2.5 gap-[3px]">
                  {blocking.length > 0 && <span className="rounded-full bg-rose-500" style={{ flex: blocking.length }} />}
                  {reviewCount > 0 && <span className="rounded-full bg-amber-500" style={{ flex: reviewCount }} />}
                  {healthyCount > 0 && <span className="rounded-full bg-emerald-300 dark:bg-emerald-700" style={{ flex: healthyCount }} />}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-rose-500" />{blocking.length} blocking</span>
                  <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-amber-500" />{reviewCount} to review</span>
                  <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-emerald-300 dark:bg-emerald-700" />{healthyCount} healthy</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Blocking issues" value={blocking.length} note="Fix before upgrading" tone={blocking.length > 0 ? "bad" : undefined} />
            <StatTile label="New Architecture ready" value={newArchReady} unit={`of ${enriched.length}`} note={`${enriched.length - newArchReady} not ready`} />
            <StatTile label="Expo replacements" value={analysis.migrations.length} note="Packages with an Expo module" />
            <StatTile
              label="Install size"
              value={totalSize > 0 ? formatBytes(totalSize) : "—"}
              note={totalSize > 0 ? "Sum of npm package sizes" : loadingLive ? "Fetching live data…" : "No live size data"}
            />
          </div>

          <nav aria-label="Report sections" className="mt-8 flex w-fit max-w-full flex-wrap gap-1 rounded-[26px] bg-muted p-[5px] text-sm font-medium">
            {sections.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSection(s.key)}
                aria-current={section === s.key ? "page" : undefined}
                className={`flex min-h-10 items-center gap-2 rounded-full px-4 transition-colors ${section === s.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {s.label}
                {s.count !== undefined && <span className="text-xs opacity-70">{s.count}</span>}
              </button>
            ))}
          </nav>

          <div className="mt-5">
            {/* ── Fix queue ── */}
            {section === "fix" && (
              <div className="flex flex-wrap items-stretch gap-5">
                <div className={`${PANEL} min-w-0 flex-[999_1_520px] !px-4`}>
                  <PanelHead className="px-3" title="Fix queue" note="Ordered by impact on the upgrade.">
                    <span className="text-sm text-muted-foreground">{completedFixes.size}/{fixQueue.length} done</span>
                  </PanelHead>
                  {fixQueue.length === 0 ? (
                    <p className="px-3 text-muted-foreground">No fixes queued. This project looks calm.</p>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {fixQueue.map((item) => {
                        const done = completedFixes.has(item.id);
                        const active = activeFix?.id === item.id;
                        return (
                          <div key={item.id} className={`flex items-center gap-1 rounded-[18px] pl-2 transition-colors ${active ? "bg-muted ring-1 ring-foreground/[0.06]" : "hover:bg-muted/60"}`}>
                            <button
                              type="button"
                              onClick={() => toggleFix(item.id)}
                              aria-label={done ? `Mark ${item.title} as not done` : `Mark ${item.title} as done`}
                              aria-pressed={done}
                              className="flex size-11 shrink-0 items-center justify-center"
                            >
                              <span className={`flex size-5 items-center justify-center rounded-md border ${done ? "border-emerald-500 bg-emerald-500 text-white" : "border-input bg-background"}`}>
                                {done && <Check size={13} />}
                              </span>
                            </button>
                            <button type="button" onClick={() => setSelectedFix(item.id)} aria-pressed={active} className="flex min-h-[68px] min-w-0 flex-1 items-center gap-4 py-3 pr-4 text-left">
                              <span className="min-w-0 flex-1">
                                <span className={`block truncate text-[15px] font-medium ${done ? "text-muted-foreground line-through" : "text-foreground"}`}>{item.title}</span>
                                <span className="mt-0.5 block text-[13px] text-muted-foreground">{item.detail}</span>
                              </span>
                              <Badge className={RISK_LEVEL_STYLES[item.impact]}>{item.impact}</Badge>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {activeFix && fixDetail && (
                  <aside aria-label="Fix detail" className="aurora-dark flex min-w-0 flex-[1_1_340px] flex-col gap-5 rounded-[32px] px-7 pb-7 pt-8">
                    <div>
                      <Badge className={RISK_DARK[activeFix.impact]}>{activeFix.impact} impact</Badge>
                      <h3 className="mt-3.5 text-[26px] font-semibold leading-[1.15] tracking-[-0.03em]">{activeFix.title}</h3>
                      {fixDetail.pkg && (
                        <p className="mt-1.5 break-words font-mono text-[13px] text-[#c9c9d2]">{fixDetail.pkg.name} {fixDetail.pkg.version} · {fixDetail.pkg.status}</p>
                      )}
                    </div>
                    <p className="text-[#c9c9d2]">{activeFix.detail}</p>
                    {fixDetail.command && (
                      <div className="flex flex-col gap-2">
                        <p className="text-[13px] text-[#c9c9d2]">{fixDetail.commandLabel}</p>
                        <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] py-1.5 pl-4 pr-1.5">
                          <code className="min-w-0 flex-1 break-words font-mono text-[12.5px]">{fixDetail.command}</code>
                          <button type="button" onClick={() => copyCommand(fixDetail.command!)} aria-label="Copy command" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.12] transition hover:bg-white/20">
                            {copiedCmd ? <Check size={15} /> : <Copy size={15} />}
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="flex flex-col gap-3">
                      <p className="text-[13px] text-[#c9c9d2]">Steps</p>
                      <ol className="flex flex-col gap-3">
                        {fixDetail.steps.map((step, i) => (
                          <li key={step} className="flex items-start gap-3">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold">{i + 1}</span>
                            <span className="min-w-0 flex-1">{inlineCode(step)}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    <div className="mt-auto flex flex-col gap-2.5 pt-2">
                      <button type="button" onClick={() => toggleFix(activeFix.id)} className="min-h-[52px] rounded-2xl bg-white font-medium text-[#121114] transition hover:bg-white/90">
                        {completedFixes.has(activeFix.id) ? "Mark as not fixed" : "Mark as fixed"}
                      </button>
                      {fixDetail.pkg && (
                        <button type="button" onClick={() => setSelectedPkg(fixDetail.pkg)} className="min-h-11 rounded-2xl bg-white/10 text-sm font-medium transition hover:bg-white/15">
                          View package details
                        </button>
                      )}
                    </div>
                  </aside>
                )}
              </div>
            )}

            {/* ── Packages ── */}
            {section === "packages" && (
              <div className={PANEL}>
                <PanelHead title="Packages" note="Select a row for full details. Tick two packages to compare them.">
                  <div className="flex flex-wrap items-center gap-2">
                    {compareSet.size === 1 && <span className="text-xs text-muted-foreground">Select 1 more to compare</span>}
                    {compareSet.size > 0 && <Button variant="ghost" size="sm" onClick={() => setCompareSet(new Set())}>Clear ({compareSet.size}/2)</Button>}
                    {compareSet.size === 2 && <Button size="sm" onClick={() => setShowCompare(true)}>Compare</Button>}
                  </div>
                </PanelHead>
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search packages…" aria-label="Search packages" className="max-w-xs" />
                  <div className="flex flex-wrap gap-1.5">
                    {[{ key: "all", label: "All" }, { key: "deps", label: "Dependencies" }, { key: "devDeps", label: "Dev" }, { key: "issues", label: "Issues" }].map(({ key, label }) => (
                      <button key={key} type="button" onClick={() => setTableTab(key)} className={`min-h-9 rounded-full px-3.5 text-[13px] font-medium transition ${tableTab === key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{label}</button>
                    ))}
                  </div>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {loadingLive ? "Fetching live data…" : `${enriched.filter((e) => e.hasLiveData).length} of ${enriched.length} with live data`}
                  </span>
                </div>
                <div className="overflow-x-auto rounded-2xl ring-1 ring-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/60">
                        <TableHead className="w-8" />
                        <SortHead col="name" label="Package" sortCol={sortCol} setSortCol={setSortCol} />
                        <TableHead>Version</TableHead>
                        {hasResolved && <TableHead>Resolved</TableHead>}
                        <TableHead>Type</TableHead>
                        <SortHead col="healthScore" label="Health" sortCol={sortCol} setSortCol={setSortCol} />
                        <SortHead col="status" label="Status" sortCol={sortCol} setSortCol={setSortCol} />
                        <TableHead>Death risk</TableHead>
                        <TableHead>New Arch</TableHead>
                        <TableHead>Expo Go</TableHead>
                        <TableHead>Bundle</TableHead>
                        {hasSize && <TableHead>npm size</TableHead>}
                        {hasDl && <TableHead>Downloads</TableHead>}
                        {hasDl && <TableHead>Last release</TableHead>}
                        <TableHead>Recommendation</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((item) => (
                        <TableRow key={item.name} className="cursor-pointer transition-colors hover:bg-muted/50" onClick={() => setSelectedPkg(item)}>
                          <TableCell onClick={(e) => { e.stopPropagation(); toggleCompare(item.name); }}>
                            <input type="checkbox" readOnly checked={compareSet.has(item.name)} className="size-4 cursor-pointer accent-[#0d9488]" aria-label={`Compare ${item.name}`} />
                          </TableCell>
                          <TableCell className="font-mono text-[13px] font-medium text-foreground">{item.name}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{item.version}</TableCell>
                          {hasResolved && <TableCell className="font-mono text-xs text-muted-foreground">{resolvedVers[item.name] ?? "—"}</TableCell>}
                          <TableCell className="text-xs text-muted-foreground">{item.category === "Dev Dependency" ? "Dev" : "Dep"}</TableCell>
                          <TableCell>{item.healthScore} <span className="text-xs text-muted-foreground">({item.healthGrade})</span></TableCell>
                          <TableCell><Badge className={STATUS_STYLES[item.status]}>{item.status}</Badge></TableCell>
                          <TableCell><Badge className={RISK_LEVEL_STYLES[item.deathRiskLevel ?? "Low"]}>{item.deathRiskScore ?? 0}/100</Badge></TableCell>
                          <TableCell><YesNo value={item.newArchitecture} /></TableCell>
                          <TableCell><YesNo value={item.hasLiveData ? !!item.expoGo : undefined} /></TableCell>
                          <TableCell><Badge className={IMPACT_STYLES[item.bundleImpact]}>{item.bundleImpact}</Badge></TableCell>
                          {hasSize && <TableCell className="text-xs text-muted-foreground">{formatBytes(item.npmSize)}</TableCell>}
                          {hasDl && <TableCell className="text-xs text-muted-foreground">{formatDownloads(item.weekDownloads)}</TableCell>}
                          {hasDl && <TableCell className="text-xs text-muted-foreground">{formatRelativeDate(item.lastRelease)}</TableCell>}
                          <TableCell className="text-xs text-muted-foreground">{item.recommendation}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {filtered.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No packages match your search.</p>}
                </div>
              </div>
            )}

            {/* ── Upgrade path ── */}
            {section === "upgrade" && (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className={PANEL}>
                  <PanelHead title="Upgrade path" note="Step-by-step route for Expo SDK and React Native." />
                  {analysis.projectType === "Expo" && (() => {
                    const from = analysis.expoInstalledMajor;
                    const to = analysis.latestExpoMajor;
                    const isLatest = from !== null && from >= to;
                    const upgradeUrl = from ? `https://docs.expo.dev/bare/upgrade/?fromSdk=${from}&toSdk=${to}` : "https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/";
                    return (
                      <UpgradeCard
                        name="Expo SDK"
                        from={from ? `SDK ${from}` : "Not detected"}
                        to={`SDK ${to}`}
                        isLatest={isLatest}
                        href={upgradeUrl}
                        linkLabel={isLatest ? "View changelog" : "Open upgrade guide"}
                        steps={!isLatest && from ? [`Run \`npx expo install expo@~${to}.0.0\`.`, "Run `npx expo-doctor` to check compatibility.", "Follow the official upgrade guide."] : []}
                      />
                    );
                  })()}
                  {analysis.projectType === "React Native" && (() => {
                    const fromRaw = analysis.rnVersionRaw?.replace(/[^0-9.]/g, "");
                    const isLatest = fromRaw === latestRn;
                    const upgradeUrl = fromRaw
                      ? `https://react-native-community.github.io/upgrade-helper/?from=${fromRaw}&to=${latestRn}`
                      : "https://react-native-community.github.io/upgrade-helper/";
                    return (
                      <UpgradeCard
                        name="React Native"
                        from={fromRaw ? `v${fromRaw}` : "Not detected"}
                        to={`v${latestRn}`}
                        isLatest={isLatest}
                        href={upgradeUrl}
                        linkLabel="Open Upgrade Helper"
                        steps={!isLatest && fromRaw ? ["Use the Upgrade Helper to see every file diff.", "Run `npx react-native upgrade` or apply the diffs by hand.", "Update native iOS and Android files as the diff instructs."] : []}
                      />
                    );
                  })()}
                  {analysis.projectType === "Unknown" && (
                    <p className="text-muted-foreground">
                      Could not detect an Expo or React Native version. Add <code className="font-mono">expo</code> or <code className="font-mono">react-native</code> to dependencies.
                    </p>
                  )}
                </div>

                <div className={PANEL}>
                  <PanelHead title="Upgrade blockers" note="Packages most likely to slow the upgrade down." />
                  <div className="flex flex-col gap-2">
                    {upgradeBlockers.length === 0 ? (
                      <p className="text-muted-foreground">No obvious upgrade blockers detected.</p>
                    ) : upgradeBlockers.map((item) => (
                      <button key={item.name} type="button" onClick={() => setSelectedPkg(item)} className={`${ROW} flex w-full items-center justify-between gap-3 text-left transition hover:bg-foreground/[0.07]`}>
                        <span className="min-w-0">
                          <span className="block truncate font-mono text-[13px] font-medium text-foreground">{item.name}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {item.isArchived ? "Archived" : item.isDeprecated ? "Deprecated" : !item.newArchitecture ? "New Architecture needs review" : item.status}
                          </span>
                        </span>
                        <Badge className={RISK_LEVEL_STYLES[item.deathRiskLevel ?? "Low"]}>{item.deathRiskScore ?? 0}/100</Badge>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── Expo migration ── */}
            {section === "expo" && (
              <div className={PANEL}>
                <PanelHead title="Expo migration" note="Packages with an Expo module that can replace them." />
                {migrationRecipes.length === 0 ? (
                  <p className="text-muted-foreground">No Expo migration opportunities detected.</p>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {migrationRecipes.map((recipe) => (
                      <div key={recipe.current} className="rounded-3xl bg-muted p-5">
                        <p className="break-words font-mono text-[13px] font-medium text-foreground">
                          {recipe.current} <span className="text-muted-foreground">→</span> <span className="text-brand">{recipe.alternative}</span>
                        </p>
                        <ol className="mt-4 flex flex-col gap-2.5">
                          {recipe.steps.map((step, i) => (
                            <li key={step} className="flex items-start gap-3 text-sm text-muted-foreground">
                              <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-foreground">{i + 1}</span>
                              <span className="min-w-0 flex-1">{inlineCode(step)}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Risk ── */}
            {section === "risk" && (
              <div className="flex flex-col gap-5">
                <div className={PANEL}>
                  <PanelHead title="Dependency death check" note="Archived, unmaintained, and deprecated packages across the project.">
                    <Badge className={RISK_LEVEL_STYLES[deathChecker.riskLevel]}>{deathChecker.riskLevel} risk</Badge>
                  </PanelHead>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <StatTile small label="Archived" value={deathChecker.archived} />
                    <StatTile small label="Unmaintained" value={deathChecker.unmaintained} />
                    <StatTile small label="Deprecated" value={deathChecker.deprecated} />
                    <StatTile small label="Risk score" value={deathChecker.avgRisk} unit="/ 100" />
                  </div>
                  {highRisk.length > 0 && (
                    <div className="mt-5 flex flex-col gap-2">
                      <p className="text-sm font-semibold text-foreground">Highest risk</p>
                      {highRisk.map((item) => (
                        <button key={item.name} type="button" onClick={() => setSelectedPkg(item)} className={`${ROW} flex w-full items-center justify-between gap-3 text-left transition hover:bg-foreground/[0.07]`}>
                          <span className="truncate font-mono text-[13px] font-medium text-foreground">{item.name}</span>
                          <Badge className={RISK_LEVEL_STYLES[item.deathRiskLevel ?? "Low"]}>{item.deathRiskScore ?? 0}/100</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                  <div className={PANEL}>
                    <PanelHead title="Risk detection" />
                    <div className="flex flex-col gap-2">
                      {analysis.risks.length === 0 ? (
                        <p className="text-muted-foreground">No risks detected. Dependencies look healthy.</p>
                      ) : analysis.risks.map((r) => (
                        <div key={r.name} className={ROW}>
                          <div className="flex items-center justify-between gap-3">
                            <span className="truncate font-mono text-[13px] font-medium text-foreground">{r.name}</span>
                            <Badge className={STATUS_STYLES[r.status]}>{r.status}</Badge>
                          </div>
                          <p className="mt-1 text-[13px] text-muted-foreground">{r.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className={PANEL}>
                    <PanelHead title="Duplicate functionality" note="Several packages doing the same job. Consider consolidating." />
                    <div className="flex flex-col gap-2">
                      {analysis.duplicates.length === 0 ? (
                        <p className="text-muted-foreground">No overlapping packages found.</p>
                      ) : analysis.duplicates.map((g) => (
                        <div key={g.category} className={ROW}>
                          <p className="text-sm font-semibold text-foreground">{g.category}</p>
                          <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{g.packages.join(" · ")}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Bundle ── */}
            {section === "bundle" && (
              <div className="flex flex-col gap-5">
                <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
                  <div className={PANEL}>
                    <PanelHead title="Bundle impact" note="Estimated from known heavy runtime packages." />
                    <div className="flex flex-col gap-2">
                      {[{ label: "Estimated APK impact", v: analysis.apkImpact }, { label: "Estimated IPA impact", v: analysis.ipaImpact }].map(({ label, v }) => (
                        <div key={label} className={`${ROW} flex items-center justify-between text-sm text-foreground`}>
                          <span>{label}</span><Badge className={IMPACT_STYLES[v]}>{v}</Badge>
                        </div>
                      ))}
                      <p className="mt-3 text-sm font-semibold text-foreground">Heaviest packages</p>
                      {analysis.topHeavy.map((item) => (
                        <div key={item.name} className={`${ROW} flex items-center justify-between gap-3`}>
                          <span className="truncate font-mono text-[13px] text-foreground">{item.name}</span><Badge className={IMPACT_STYLES[item.bundleImpact]}>{item.bundleImpact}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={PANEL}>
                    <PanelHead title="Install size" note={hasSize ? "npm install size, live from the registry." : loadingLive ? "Fetching live sizes…" : "Estimated impact. Live sizes were not available."} />
                    <div className="flex flex-col gap-3">
                      {hasSize ? (() => {
                        const max = Math.max(...topBySize.map((e) => e.npmSize ?? 0));
                        return topBySize.map((pkg) => {
                          const pct = max > 0 ? ((pkg.npmSize ?? 0) / max) * 100 : 0;
                          const bar = pct > 70 ? "bg-rose-500" : pct > 40 ? "bg-amber-500" : "bg-emerald-500";
                          return <BarRow key={pkg.name} name={pkg.name} pct={pct} bar={bar} value={formatBytes(pkg.npmSize)} onClick={() => setSelectedPkg(pkg)} />;
                        });
                      })() : (["High", "Medium", "Low"] as const).flatMap((level) =>
                        enriched.filter((e) => e.bundleImpact === level).slice(0, 4).map((pkg) => (
                          <BarRow
                            key={pkg.name}
                            name={pkg.name}
                            pct={level === "High" ? 90 : level === "Medium" ? 55 : 25}
                            bar={level === "High" ? "bg-rose-500" : level === "Medium" ? "bg-amber-500" : "bg-emerald-500"}
                            value={level}
                            onClick={() => setSelectedPkg(pkg)}
                          />
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {hasDl && (
                  <div className={PANEL}>
                    <PanelHead title="Download rankings" note="Weekly downloads from npm." />
                    <div className="flex flex-col gap-3">
                      {(() => {
                        const max = Math.max(...topByDl.map((e) => e.weekDownloads ?? 0));
                        return topByDl.map((pkg) => (
                          <BarRow key={pkg.name} name={pkg.name} pct={max > 0 ? ((pkg.weekDownloads ?? 0) / max) * 100 : 0} bar="bg-[#0d9488]" value={formatDownloads(pkg.weekDownloads)} onClick={() => setSelectedPkg(pkg)} />
                        ));
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Platforms ── */}
            {section === "platforms" && (
              <div className={PANEL}>
                <PanelHead title="Platform support" note="From React Native Directory. Select a row for details." />
                {!hasPlatform ? (
                  <p className="text-muted-foreground">{loadingLive ? "Fetching platform data…" : "No platform data is available for these packages."}</p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl ring-1 ring-border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/60">
                          <th className="px-4 py-3 text-left font-medium text-muted-foreground">Package</th>
                          {([
                            ["iOS", <AppleIcon key="ios" />],
                            ["Android", <AndroidIcon key="and" />],
                            ["Web", <Globe key="web" size={13} />],
                            ["tvOS", <Tv key="tv" size={13} />],
                            ["visionOS", <Glasses key="vis" size={13} />],
                            ["Windows", <WindowsIcon key="win" />],
                            ["Expo Go", null],
                          ] as const).map(([label, icon]) => (
                            <th key={label} className="px-4 py-3 text-center font-medium text-muted-foreground">
                              <span className="flex items-center justify-center gap-1.5 whitespace-nowrap">{icon}{label}</span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {platformPkgs.map((pkg) => (
                          <tr key={pkg.name} className="cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-muted/50" onClick={() => setSelectedPkg(pkg)}>
                            <td className="max-w-[220px] truncate px-4 py-2.5 font-mono text-[13px] font-medium text-foreground">{pkg.name}</td>
                            <PlatformDot v={pkg.platforms?.ios} label="iOS" />
                            <PlatformDot v={pkg.platforms?.android} label="Android" />
                            <PlatformDot v={pkg.platforms?.web} label="Web" />
                            <PlatformDot v={pkg.platforms?.tvos} label="tvOS" />
                            <PlatformDot v={pkg.platforms?.visionos} label="visionOS" />
                            <PlatformDot v={pkg.platforms?.windows} label="Windows" />
                            <PlatformDot v={pkg.expoGo ?? undefined} label="Expo Go" />
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ── PR policy ── */}
            {section === "policy" && (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className={PANEL}>
                  <PanelHead title="PR policy checks" note="A CI-ready summary for dependency update pull requests." />
                  <div className="flex flex-col gap-2">
                    {policyChecks.map((check) => (
                      <div key={check.label} className={`${ROW} flex items-center justify-between gap-3`}>
                        <div>
                          <p className="text-sm font-medium text-foreground">{check.label}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{check.detail}</p>
                        </div>
                        <Badge className={policyStyle(check.status)}>{check.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={PANEL}>
                  <PanelHead title="Share report and badge" note="Create a public report link or a README badge." />
                  <div className="rounded-3xl bg-muted p-5">
                    <p className="eyebrow">README badge</p>
                    <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-background px-3.5 py-2 text-sm font-medium text-foreground ring-1 ring-border">
                      Package Health
                      <Badge className={analysis.avgHealth >= 80 ? RISK_LEVEL_STYLES.Low : analysis.avgHealth >= 60 ? RISK_LEVEL_STYLES.Medium : RISK_LEVEL_STYLES.High}>
                        {grade(analysis.avgHealth)}
                      </Badge>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <Button variant="outline" onClick={share}>
                      {copied ? <><Check size={15} />Link copied</> : <><Share2 size={15} />Copy report link</>}
                    </Button>
                    <Button onClick={copyBadge}>
                      {copiedBadge ? <><Check size={15} />Badge copied</> : <><Copy size={15} />Copy badge Markdown</>}
                    </Button>
                  </div>
                  <p className="mt-4 text-[13px] text-muted-foreground">
                    Report links encode the package.json in the URL hash, so they work without storing project data on a server.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Single package check */}
      <div className="mt-20 rounded-[32px] bg-muted p-7 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div className="max-w-md">
            <p className="eyebrow">Single package check</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-foreground">Will this package survive?</h2>
            <p className="mt-2 text-muted-foreground">Check release recency, bus factor, contributors, and risk level for any npm package.</p>
          </div>
          <div className="flex min-w-0 flex-[1_1_340px] flex-wrap gap-2.5 sm:max-w-lg">
            <Input
              value={surviveName}
              onChange={(e) => setSurviveName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void checkSurvivability(); }}
              placeholder="react-native-camera"
              aria-label="npm package name"
              className="h-12 min-w-0 flex-1 font-mono"
            />
            <Button className="h-12 px-5" onClick={() => void checkSurvivability()} disabled={surviveLoading}>
              {surviveLoading ? "Checking…" : "Check package"}
            </Button>
          </div>
        </div>

        {surviveError && <p className="mt-4 text-sm text-rose-600 dark:text-rose-300">{surviveError}</p>}

        {surviveReport && (
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Last release", value: formatRelativeDate(surviveReport.lastRelease) },
              { label: "Bus factor", value: surviveReport.busFactor ?? "—" },
              { label: "Contributors", value: surviveReport.contributorCount ?? "—" },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-3xl bg-background px-5 py-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-foreground">{value}</p>
              </div>
            ))}
            <div className="rounded-3xl bg-background px-5 py-4">
              <p className="text-sm text-muted-foreground">Risk level</p>
              <div className="mt-1 flex items-center gap-2.5">
                <span className="text-2xl font-semibold tracking-[-0.03em] text-foreground">{surviveReport.riskScore}<span className="text-base text-muted-foreground"> / 100</span></span>
                <Badge className={RISK_LEVEL_STYLES[surviveReport.riskLevel]}>{surviveReport.riskLevel}</Badge>
              </div>
            </div>
          </div>
        )}
      </div>

      <DeepDivePanel pkg={selectedPkg} onClose={() => setSelectedPkg(null)} />
      {showCompare && compareItems && <CompareModal pkgs={compareItems} onClose={() => setShowCompare(false)} />}
    </section>
  );
}

// ─── Report building blocks ───────────────────────────────────────────────────

type SectionKey = "fix" | "packages" | "upgrade" | "expo" | "risk" | "bundle" | "platforms" | "policy";

const PANEL = "rounded-[32px] bg-card p-6 ring-1 ring-foreground/[0.07] shadow-[0_24px_50px_-30px_rgb(20_60_110/0.3)] sm:p-7 dark:shadow-none";
const PANE = "flex h-full min-h-[380px] flex-col gap-4 rounded-[22px] bg-card p-5 ring-1 ring-foreground/[0.06] sm:p-6";
const ROW = "rounded-2xl bg-muted px-4 py-3";

const RISK_DARK: Record<RiskLevel, string> = {
  Low: "bg-emerald-400/20 text-emerald-200",
  Medium: "bg-amber-400/20 text-amber-200",
  High: "bg-rose-400/20 text-rose-200",
};

/** Renders `backtick` spans in a step as inline code. */
function inlineCode(text: string) {
  return text.split("`").map((part, i) =>
    i % 2 === 1 ? <code key={i} className="font-mono text-[0.92em]">{part}</code> : part
  );
}

function ScoreRing({ score, size = 104 }: { score: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const stroke = score >= 80 ? "#12b76a" : score >= 60 ? "#f5a524" : "#d92d20";
  return (
    <svg viewBox="0 0 104 104" width={size} height={size} role="img" aria-label={`Health score ${score} out of 100`} className="shrink-0">
      <circle cx="52" cy="52" r={r} fill="none" strokeWidth="9" className="stroke-foreground/10" />
      <circle cx="52" cy="52" r={r} fill="none" strokeWidth="9" stroke={stroke} strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} transform="rotate(-90 52 52)" />
      <text x="52" y="63" textAnchor="middle" className="fill-foreground text-[32px] font-semibold tracking-[-0.03em]">{score}</text>
    </svg>
  );
}

function StatTile({ label, value, unit, note, tone, small }: { label: string; value: React.ReactNode; unit?: string; note?: string; tone?: "bad"; small?: boolean }) {
  return (
    <div className={`rounded-3xl bg-muted ${small ? "px-5 py-4" : "px-6 py-[22px]"}`}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-1.5 font-semibold leading-[1.1] tracking-[-0.04em] ${small ? "text-[28px]" : "text-4xl"} ${tone === "bad" ? "text-rose-600 dark:text-rose-300" : "text-foreground"}`}>
        {value}
        {unit && <span className="text-lg tracking-[-0.01em] text-muted-foreground"> {unit}</span>}
      </p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

function PanelHead({ title, note, children, className = "" }: { title: string; note?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={`mb-5 flex flex-wrap items-end justify-between gap-3 ${className}`}>
      <div>
        <h3 className="text-[26px] font-semibold leading-[1.15] tracking-[-0.03em] text-foreground">{title}</h3>
        {note && <p className="mt-1 text-muted-foreground">{note}</p>}
      </div>
      {children}
    </div>
  );
}

function YesNo({ value }: { value?: boolean }) {
  if (value === undefined) return <span className="text-muted-foreground/60">—</span>;
  return value
    ? <Check size={15} className="text-emerald-600 dark:text-emerald-400" aria-label="Yes" />
    : <X size={15} className="text-muted-foreground/60" aria-label="No" />;
}

function BarRow({ name, pct, bar, value, onClick }: { name: string; pct: number; bar: string; value: string; onClick: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onClick} className="w-40 shrink-0 truncate text-left font-mono text-[13px] font-medium text-foreground transition hover:text-brand sm:w-52">{name}</button>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full transition-all duration-700 ${bar}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-20 shrink-0 text-right text-xs text-muted-foreground">{value}</span>
    </div>
  );
}

function UpgradeCard({ name, from, to, isLatest, href, linkLabel, steps }: { name: string; from: string; to: string; isLatest: boolean; href: string; linkLabel: string; steps: string[] }) {
  return (
    <div className="rounded-3xl bg-muted p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-foreground">{name}</p>
          <p className="font-mono text-[13px] text-muted-foreground">{from} → <span className="font-medium text-foreground">{to}</span></p>
        </div>
        <Badge className={isLatest ? RISK_LEVEL_STYLES.Low : RISK_LEVEL_STYLES.Medium}>{isLatest ? "Up to date" : "Upgrade available"}</Badge>
      </div>
      {steps.length > 0 && (
        <ol className="mt-4 flex flex-col gap-2.5">
          {steps.map((step, i) => (
            <li key={step} className="flex items-start gap-3 text-sm text-muted-foreground">
              <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1">{inlineCode(step)}</span>
            </li>
          ))}
        </ol>
      )}
      <a href={href} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-background px-4 text-sm font-medium text-foreground ring-1 ring-border transition hover:bg-background/70">
        <ExternalLink size={14} aria-hidden="true" />{linkLabel}
      </a>
    </div>
  );
}
