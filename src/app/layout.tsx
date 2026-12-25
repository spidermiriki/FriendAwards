import type { Metadata, Viewport } from "next";
import { Cinzel, Manrope } from "next/font/google";
import StageLights from "@/components/StageLights";
import SitePresenter from "@/components/SitePresenter";
import "./globals.css";

const display = Cinzel({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "700", "900"],
});

const body = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FriendAwards 2026",
  description: "Les awards du Nouvel An entre potes.",
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <StageLights />
        <SitePresenter>
          <div className="relative z-10 flex flex-1 flex-col">{children}</div>
        </SitePresenter>
      </body>
    </html>
  );
}
