import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AppProviders } from "@/components/app-providers";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Recipe Book",
    template: "%s | Recipe Book",
  },
  description: "Save, organize, and share the recipes you love.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppProviders>
          <SiteHeader />
          <main className="app-main">{children}</main>
          <footer className="site-footer">
            <span>Made for the recipes worth keeping.</span>
            <span>Recipe Book</span>
          </footer>
        </AppProviders>
      </body>
    </html>
  );
}
