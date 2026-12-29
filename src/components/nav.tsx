import Link from "next/link";

const items = [
  { href: "/", label: "Ranks", icon: "🏆" },
  { href: "/upload", label: "Drink", icon: "📸" },
  { href: "/stats", label: "Stats", icon: "📊" },
  { href: "/groups", label: "Group", icon: "👥" },
];

export function Nav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-white/10 bg-[#0b0b12]/90 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md justify-around py-2">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="flex flex-col items-center px-4 py-1 text-xs text-white/70">
              <span className="text-xl">{i.icon}</span>
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
