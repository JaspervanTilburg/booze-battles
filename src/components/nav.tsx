"use client";
import { Camera, ChartColumn, Map as MapIcon, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Ranks", icon: Trophy },
  { href: "/map", label: "Map", icon: MapIcon },
  { href: "/upload", label: "Drink", icon: Camera },
  { href: "/stats", label: "Stats", icon: ChartColumn },
  { href: "/groups", label: "Group", icon: Users, also: "/profile" },
];

export function Nav() {
  const path = usePathname();
  if (path === "/login") return null; // every tab would lead back here
  return <NavBar path={path} />;
}

/** Without a path no tab is highlighted, which is what prerendered dynamic routes show first. */
export function NavBar({ path }: { path?: string }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md px-2 py-2">
        {items.map(({ href, label, icon: Icon, also }) => {
          const active = path !== undefined
            && (href === "/" ? path === "/" : path.startsWith(href) || (also !== undefined && path.startsWith(also)));
          return (
            <li key={href} className="flex-1">
              <Link
                href={href} aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 rounded-2xl text-xs ${active ? "font-semibold text-accent" : "text-muted"}`}
              >
                <span className={`rounded-full px-4.5 py-1 ${active ? "bg-accent-soft" : ""}`}>
                  <Icon aria-hidden size={23} strokeWidth={active ? 2.1 : 1.8} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
