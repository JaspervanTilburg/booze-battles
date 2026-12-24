import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/nav";
import { RegisterSW } from "@/components/register-sw";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BoozeBattle",
  description: "The drinking leaderboard for you and your friends",
  appleWebApp: { capable: true, title: "BoozeBattle", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#0b0b12", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased dark`}>
      <body className="min-h-full bg-[#0b0b12] text-white font-sans pb-24">
        <main className="mx-auto max-w-md px-4 pt-6">{children}</main>
        <Nav />
        <RegisterSW />
      </body>
    </html>
  );
}
