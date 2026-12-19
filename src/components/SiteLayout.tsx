import type { ReactNode } from "react";

import { ContactStrip } from "@/components/ContactStrip";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SkipLink } from "@/components/SkipLink";

export function SiteLayout({
  children,
  overlayHeader = false,
}: {
  children: ReactNode;
  overlayHeader?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SkipLink />
      <SiteHeader overlay={overlayHeader} />
      <main id="main-content" tabIndex={-1} className={overlayHeader ? "flex-1" : "flex-1 pt-16"}>{children}</main>
      <ContactStrip />
      <SiteFooter />
    </div>
  );
}
