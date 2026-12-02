import type { Metadata } from "next";

import { PublicReportViewer } from "@/components/report/public-report-viewer";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = {
  title: "Shared Dependency Report — Package Intelligence",
  description:
    "A shareable Package Intelligence report for React Native and Expo dependency health.",
};

export default function ReportPage() {
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div aria-hidden="true" className="aurora pointer-events-none absolute inset-x-0 top-0 h-[760px]" />
      <div className="relative">
        <SiteHeader
          links={[{ href: "/changelog", label: "Changelog" }]}
          cta={{ href: "/#analyzer", label: "Analyze a project" }}
        />
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-20 sm:px-6">
          <PublicReportViewer />
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}
