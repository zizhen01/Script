"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clapperboard, FileText, Subtitles } from "lucide-react";

const navItems = [
  { href: "/", label: "Workbench", icon: FileText },
  { href: "/sub", label: "Subtitle", icon: Subtitles }
];

export function GlobalNav() {
  const pathname = usePathname();

  return (
    <nav className="flex h-full w-16 flex-col border-r border-ink/15 bg-ink text-paper">
      <div className="flex h-14 shrink-0 items-center justify-center border-b border-paper/10">
        <Clapperboard size={20} />
      </div>

      <div className="flex flex-1 flex-col gap-1 p-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`flex flex-col items-center gap-1 rounded p-2 text-xs transition ${
                isActive
                  ? "bg-paper text-ink"
                  : "text-paper/60 hover:bg-paper/10 hover:text-paper"
              }`}
            >
              <item.icon size={18} />
              <span className="scale-90">{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="shrink-0 border-t border-paper/10 p-2 text-center text-[10px] text-paper/40">
        VTS
      </div>
    </nav>
  );
}
