const futureFeatures = [
  "GitHub repository import",
  "npm package intelligence",
  "PR policy checks",
  "Migration recipes",
  "Upgrade blockers",
  "Team reports",
  "AI-powered recommendations",
  "Expo SDK upgrade assistant",
  "Saved project dashboard",
];

export function FutureFeatures() {
  return (
    <section className="rounded-[40px] bg-gradient-to-br from-[#e1f6f2] via-[#eef3ff] to-[#f3eeff] p-8 text-[#121114] md:p-14">
      <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium shadow-[0_0_0_1px_rgb(18_17_20/0.05)]">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-[#0d9488]" />
        Roadmap
      </span>
      <h2 className="display mt-6 text-4xl md:text-6xl">
        Built for <span className="text-gradient">what comes next.</span>
      </h2>
      <p className="mt-5 max-w-md text-lg text-[#55555f]">
        Shipped and planned capabilities for dependency intelligence.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        {futureFeatures.map((feature) => (
          <span
            key={feature}
            className="rounded-full bg-white px-4 py-2 text-sm font-medium shadow-[0_0_0_1px_rgb(18_17_20/0.05)]"
          >
            {feature}
          </span>
        ))}
      </div>
    </section>
  );
}
