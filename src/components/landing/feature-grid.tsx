import { Activity, Check, Code2, Smartphone, UserRound } from "lucide-react";

const stats = [
  {
    icon: Activity,
    title: "Live data",
    description: "Pulled from npm and GitHub on every run",
  },
  {
    icon: Smartphone,
    title: "7 platforms",
    description: "iOS, Android, Web, tvOS, visionOS, Windows, Expo Go",
  },
  {
    icon: UserRound,
    title: "No account",
    description: "Paste a file and get the report",
  },
  {
    icon: Code2,
    title: "Open source",
    description: "Read the code or contribute on GitHub",
  },
];

/** Illustrative rows for the "risk detection" feature card. */
const riskRows = [
  { name: "react-native-camera", label: "Archived", tone: "bad" },
  { name: "react-native-document-picker", label: "Deprecated", tone: "bad" },
  { name: "react-native-video", label: "Needs review", tone: "warn" },
  { name: "react-native-reanimated", label: "Healthy", tone: "good" },
  { name: "expo-status-bar", label: "Healthy", tone: "good" },
] as const;

const toneDot = { bad: "bg-rose-500", warn: "bg-amber-500", good: "bg-emerald-500" };
const tonePill = {
  bad: "bg-rose-50 text-rose-700",
  warn: "bg-amber-50 text-amber-800",
  good: "bg-emerald-50 text-emerald-700",
};

const reportSections = [
  "Upgrade blockers",
  "Migration recipes",
  "PR policy checks",
  "Bundle impact",
  "Platform matrix",
  "Compare",
  "Markdown export",
  "Share badge",
];

const recipeSteps = [
  "Install expo-image with npx expo install.",
  "Replace FastImage imports with Image.",
  "Review caching and placeholder props.",
];

export function StatTiles() {
  return (
    <section aria-label="At a glance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map(({ icon: Icon, title, description }) => (
        <div key={title} className="rounded-3xl bg-muted p-6">
          <Icon size={20} className="text-brand" aria-hidden="true" />
          <p className="mt-6 text-[1.625rem] font-semibold leading-tight tracking-[-0.03em] text-foreground">
            {title}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
      ))}
    </section>
  );
}

export function FeatureGrid() {
  return (
    <div className="mt-14 grid gap-5 md:grid-cols-6">
      {/* Risk detection */}
      <div className="flex min-h-[420px] flex-col gap-6 overflow-hidden rounded-[32px] bg-gradient-to-br from-[#e1f6f2] to-[#f0faf8] px-8 pt-10 text-[#121114] md:col-span-4 md:flex-row md:px-10">
        <div className="md:w-[44%]">
          <h3 className="text-[1.625rem] font-semibold leading-[1.15] tracking-[-0.03em]">
            Find dead packages first
          </h3>
          <p className="mt-3 max-w-[280px] text-[#55555f]">
            Archived, deprecated, and unmaintained dependencies are flagged with a clear risk
            level.
          </p>
        </div>
        <div className="flex-1 self-end rounded-t-3xl bg-white px-[18px] pb-2 pt-[18px] shadow-[0_0_0_1px_rgb(18_17_20/0.05),0_24px_50px_-20px_rgb(13_90_84/0.35)]">
          <div className="flex items-center justify-between px-1.5 pb-3">
            <span className="text-[15px] font-semibold">Risk detection</span>
            <span className="text-xs text-[#6a6a74]">Example</span>
          </div>
          {riskRows.map((row) => (
            <div
              key={row.name}
              className="flex items-center gap-2.5 border-t border-[#f0f0f3] px-1.5 py-3"
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${toneDot[row.tone]}`} />
              <span className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{row.name}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tonePill[row.tone]}`}
              >
                {row.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Expo mapping */}
      <div className="flex min-h-[420px] flex-col justify-between gap-8 rounded-[32px] bg-gradient-to-br from-[#e4edff] to-[#f2f6ff] px-8 pb-8 pt-10 text-[#121114] md:col-span-2">
        <div>
          <h3 className="text-[1.625rem] font-semibold leading-[1.15] tracking-[-0.03em]">
            Swap to Expo in one command
          </h3>
          <p className="mt-3 text-[#55555f]">
            Each package is matched to the Expo module that replaces it.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <div className="rounded-2xl bg-[#121114] px-[18px] py-[15px] font-mono text-[12.5px] text-white">
            npx expo install expo-camera
          </div>
          <div className="flex items-center gap-2 self-end rounded-full bg-white px-4 py-2 text-[13px] font-medium text-emerald-700 shadow-[0_0_0_1px_rgb(18_17_20/0.05),0_10px_24px_-12px_rgb(30_60_160/0.4)]">
            <Check size={14} strokeWidth={3} aria-hidden="true" />
            Replaces react-native-camera
          </div>
        </div>
      </div>

      {/* New Architecture */}
      <div className="flex min-h-[420px] flex-col justify-between gap-8 rounded-[32px] bg-muted px-8 pb-8 pt-10 md:col-span-2">
        <div>
          <p className="eyebrow">Readiness</p>
          <div
            role="img"
            aria-label="Illustration of a readiness meter"
            className="mt-5 flex h-2.5 gap-[3px]"
          >
            <span className="flex-[6] rounded-full bg-[#0d9488]" />
            <span className="flex-1 rounded-full bg-foreground/15" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
            <span className="rounded-full bg-background px-3 py-1.5 font-medium text-foreground">
              Fabric
            </span>
            <span className="rounded-full bg-background px-3 py-1.5 font-medium text-foreground">
              TurboModules
            </span>
            <span className="rounded-full bg-background px-3 py-1.5 font-medium text-foreground">
              Expo Go
            </span>
          </div>
        </div>
        <div>
          <h3 className="text-[1.375rem] font-semibold leading-[1.15] tracking-[-0.03em] text-foreground">
            New Architecture readiness
          </h3>
          <p className="mt-2 text-[15px] text-muted-foreground">
            See what still blocks Fabric and TurboModules.
          </p>
        </div>
      </div>

      {/* Fix queue */}
      <div className="aurora-dark flex min-h-[420px] flex-col gap-8 rounded-[32px] p-8 md:col-span-4 md:flex-row md:p-10">
        <div className="md:w-1/2">
          <h3 className="text-[1.625rem] font-semibold leading-[1.15] tracking-[-0.03em]">
            A fix queue, with the steps
          </h3>
          <p className="mt-3 max-w-xs text-[#c9c9d2]">
            Every finding becomes a task with a replacement, a command, and a migration recipe.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-[13px]">
            {reportSections.map((label) => (
              <span key={label} className="rounded-full border border-white/20 px-3.5 py-1.5">
                {label}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-3.5 self-center rounded-3xl border border-white/15 bg-white/[0.08] p-[22px]">
          <p className="font-mono text-[12.5px] text-[#c9c9d2]">
            react-native-fast-image → expo-image
          </p>
          {recipeSteps.map((step, index) => (
            <div key={step} className="flex items-start gap-3">
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  index === 0 ? "bg-white text-[#121114]" : "bg-white/15"
                }`}
              >
                {index + 1}
              </span>
              <span className={`text-[14.5px] ${index === 0 ? "" : "text-[#c9c9d2]"}`}>
                {step}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
