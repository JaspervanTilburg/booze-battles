import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Sora } from "next/font/google";
import "./globals.css";
import { Nav, NavBar } from "@/components/nav";
import { RegisterSW } from "@/components/register-sw";

const sora = Sora({ variable: "--font-sora", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "BoozeBattles",
  description: "The drinking leaderboard for you and your friends",
  appleWebApp: { capable: true, title: "BoozeBattles", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-icon.png" }, // under /icons so the login gate in proxy.ts lets it through
};
export const viewport: Viewport = { themeColor: "#1c1026", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sora.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas pb-[calc(7rem+env(safe-area-inset-bottom))] font-sans text-ink">
        <main className="mx-auto max-w-md px-4 pt-[calc(1.5rem+env(safe-area-inset-top))]">{children}</main>
        <Suspense fallback={<NavBar />}>
          <Nav />
        </Suspense>
        <RegisterSW />
      </body>
    </html>
  );
}
