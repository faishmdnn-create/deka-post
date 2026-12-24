"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Layers,
  Wrench,
  LayoutDashboard,
  CreditCard,
  ShieldCheck,
  Sun,
  Moon,
  Monitor,
  User,
  LogOut,
  Coins,
} from "lucide-react";

export interface NavUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: string;
  creditBalance: number;
}

type ThemePref = "light dark" | "light" | "dark";

export function SiteShell({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser?: NavUser | null;
}) {
  const pathname = usePathname();
  const [user, setUser] = useState<NavUser | null>(initialUser ?? null);
  const [theme, setTheme] = useState<ThemePref>("light dark");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("dp-color-scheme");
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
      }
    } catch {
      // ignore storage access errors
    }

    if (initialUser === undefined) {
      fetch("/api/auth/me")
        .then((r) => r.json())
        .then((d) => {
          if (d?.user) setUser(d.user);
        })
        .catch(() => {});
    }
  }, [initialUser]);

  const cycleTheme = () => {
    const next: ThemePref =
      theme === "light dark" ? "dark" : theme === "dark" ? "light" : "light dark";
    setTheme(next);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", next);
    try {
      if (next === "light dark") localStorage.removeItem("dp-color-scheme");
      else localStorage.setItem("dp-color-scheme", next);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = "/";
  };

  const navItems = [
    { href: "/", label: "Home", icon: Layers },
    { href: "/tools", label: "Tools", icon: Wrench },
    { href: "/pricing", label: "Pricing", icon: CreditCard },
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  ];

  if (user?.role === "ADMIN") {
    navItems.push({ href: "/admin", label: "Admin", icon: ShieldCheck });
  }

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-0">
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          borderColor: "var(--dp-border)",
          backgroundColor: "color-mix(in srgb, var(--dp-surface) 88%, transparent)",
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-white text-sm tracking-tight"
              style={{ backgroundColor: "var(--dp-accent)" }}
            >
              DP
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-extrabold tracking-tight text-base">DEKA POST</span>
              <span
                className="text-[11px] font-medium tracking-wide"
                style={{ color: "var(--dp-text-muted)" }}
              >
                DIGITAL TOOLS PLATFORM
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                  style={{
                    backgroundColor: active ? "var(--dp-accent-soft)" : "transparent",
                    color: active ? "var(--dp-accent)" : "var(--dp-text-muted)",
                  }}
                >
                  <item.icon className="w-4 h-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Color theme: ${theme === "light dark" ? "System" : theme}. Click to switch.`}
              className="w-10 h-10 rounded-lg flex items-center justify-center border transition-colors"
              style={{
                borderColor: "var(--dp-border)",
                backgroundColor: "var(--dp-surface-2)",
              }}
              title={`Theme: ${theme === "light dark" ? "System" : theme}`}
            >
              {theme === "light" ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : theme === "dark" ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Monitor className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard"
                  className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold"
                  style={{
                    borderColor: "var(--dp-border)",
                    backgroundColor: "var(--dp-surface-2)",
                  }}
                >
                  <Coins className="w-3.5 h-3.5 text-blue-500" aria-hidden="true" />
                  <span>{user.creditBalance} Credits</span>
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: "var(--dp-accent-soft)",
                      color: "var(--dp-accent)",
                    }}
                  >
                    {user.role}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="w-10 h-10 rounded-lg flex items-center justify-center border transition-colors"
                  style={{
                    borderColor: "var(--dp-border)",
                    backgroundColor: "var(--dp-surface-2)",
                  }}
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                href="/auth"
                className="dp-btn-primary px-4 text-sm flex items-center gap-2"
              >
                <User className="w-4 h-4" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer
        className="border-t py-8 mt-12 hidden md:block"
        style={{ borderColor: "var(--dp-border)", backgroundColor: "var(--dp-surface)" }}
      >
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm" style={{ color: "var(--dp-text-muted)" }}>
          <div className="flex items-center gap-2">
            <span className="font-bold" style={{ color: "var(--dp-text)" }}>DEKA POST</span>
            <span>· Independent All-in-One Digital Tools Ecosystem</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/tools" className="hover:underline">Tool Catalog</Link>
            <Link href="/pricing" className="hover:underline">Membership & Credits</Link>
            <Link href="/dashboard" className="hover:underline">Dashboard</Link>
            <Link href="/auth" className="hover:underline">Account</Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t flex items-center justify-around h-16 px-2 backdrop-blur-md"
        style={{
          borderColor: "var(--dp-border)",
          backgroundColor: "color-mix(in srgb, var(--dp-surface) 94%, transparent)",
        }}
      >
        {navItems.slice(0, 4).map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className="flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium min-w-[60px]"
              style={{ color: active ? "var(--dp-accent)" : "var(--dp-text-muted)" }}
            >
              <item.icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <Link
          href={user ? (user.role === "ADMIN" ? "/admin" : "/dashboard") : "/auth"}
          className="flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium min-w-[60px]"
          style={{
            color:
              pathname.startsWith("/auth") || pathname.startsWith("/admin")
                ? "var(--dp-accent)"
                : "var(--dp-text-muted)",
          }}
        >
          {user?.role === "ADMIN" ? (
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          ) : (
            <User className="w-5 h-5" aria-hidden="true" />
          )}
          <span>{user ? (user.role === "ADMIN" ? "Admin" : "Account") : "Sign In"}</span>
        </Link>
      </nav>
    </div>
  );
}
