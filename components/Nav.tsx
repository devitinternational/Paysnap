"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

const LINKS = [
  { href: "/run", label: "Run" },
  { href: "/team", label: "Team" },
  { href: "/history", label: "History" },
  { href: "/settings", label: "Settings" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-b-[3px] border-ink bg-paper sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-6 py-3 flex items-center gap-4 flex-wrap">
        <Link href="/run" className="font-head font-bold text-2xl">Paysnap</Link>
        <nav className="flex gap-2">
          {LINKS.map((l) => {
            const active = path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`nb-btn text-sm py-1 ${active ? "bg-primary text-white" : "bg-white"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <button onClick={() => signOut({ callbackUrl: "/login" })} className="nb-btn bg-white text-sm py-1 ml-auto">
          Sign out
        </button>
      </div>
    </header>
  );
}
