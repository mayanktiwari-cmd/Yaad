"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Read" },
  { href: "/library", label: "Library" },
  { href: "/notes", label: "Notes" },
  { href: "/revise", label: "Revise" },
  { href: "/profile", label: "Profile" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [dueCount, setDueCount] = useState(0);

  useEffect(() => {
    function loadDue() {
      fetch("/api/revise?view=count")
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as { dueCount?: number };
          if (typeof data.dueCount === "number") setDueCount(data.dueCount);
        })
        .catch(() => {});
    }
    loadDue();
    window.addEventListener("yaad-reviews-changed", loadDue);
    return () => window.removeEventListener("yaad-reviews-changed", loadDue);
  }, [pathname]);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            Yaad
          </Link>
          <nav className="desktop-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active ? "nav-link active" : "nav-link"}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                  {item.href === "/revise" && dueCount > 0 && (
                    <span className="badge">{dueCount}</span>
                  )}
                </Link>
              );
            })}
          </nav>
          <ThemeToggle />
        </div>
      </header>

      <main className="main">{children}</main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? "mobile-nav-link active" : "mobile-nav-link"}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
              {item.href === "/revise" && dueCount > 0 && (
                <span className="badge">{dueCount}</span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
