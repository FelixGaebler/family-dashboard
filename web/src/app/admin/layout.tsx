"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks, Settings, ShoppingBasket } from "lucide-react";
import { get } from "@/lib/api";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/admin/einkauf/", label: "Einkauf", Icon: ShoppingBasket },
  { href: "/admin/todos/", label: "To-dos", Icon: ListChecks },
  { href: "/admin/einstellungen/", label: "Einstellungen", Icon: Settings },
];

// Phone admin shell: pairing check once for all pages, icon navigation on top.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [paired, setPaired] = useState<boolean | null>(null);
  useEffect(() => {
    // The phone follows its own system theme; the display has its own schedule.
    document.documentElement.classList.toggle("dark", matchMedia("(prefers-color-scheme: dark)").matches);
    get<{ paired: boolean }>("/api/me").then((m) => setPaired(m?.paired ?? false));
  }, []);

  if (paired === null) return <main className="p-6 text-lg">Lade …</main>;
  if (!paired)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6 text-lg">
        <h1 className="font-heading text-2xl">DayDock</h1>
        <p className="text-muted-foreground">Dieses Handy ist noch nicht verbunden. Am Display auf „Handy verbinden“ tippen und den QR-Code scannen.</p>
      </main>
    );

  return (
    <div className="min-h-dvh bg-background">
      <nav className="sticky top-0 z-10 border-b border-border bg-background">
        <ul className="mx-auto grid max-w-xl grid-cols-3">
          {tabs.map(({ href, label, Icon }) => {
            const active = path === href || path === href.slice(0, -1);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 border-b-2 text-sm",
                    active ? "border-primary font-bold text-foreground" : "border-transparent text-muted-foreground",
                  )}
                >
                  <Icon className="size-6" aria-hidden />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <main className="mx-auto flex max-w-xl flex-col gap-4 p-4 pb-10">{children}</main>
    </div>
  );
}
