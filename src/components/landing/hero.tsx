"use client";

import { motion } from "framer-motion";
import { Upload } from "lucide-react";

export function Hero() {
  return (
    <section className="px-2 pb-16 pt-20 text-center sm:pt-24">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className="display text-[clamp(3.25rem,8.4vw,6.5rem)] text-foreground">
          Know every package
          <br />
          <span className="text-gradient">before you upgrade.</span>
        </h1>
        <p className="mx-auto mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-[1.1875rem]">
          Drop in a package.json and see which dependencies are dead, which
          block the New Architecture, and what Expo already replaces.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href="#analyzer"
            className="flex min-h-[54px] items-center gap-2.5 rounded-2xl bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary/85"
          >
            <Upload size={18} aria-hidden="true" />
            Analyze package.json
          </a>
          <a
            href="#features"
            className="glass flex min-h-[54px] items-center rounded-2xl px-6 font-medium text-foreground"
          >
            See what it checks
          </a>
        </div>
      </motion.div>
    </section>
  );
}
