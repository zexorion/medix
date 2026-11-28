"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronsUpDown } from "lucide-react";
import { LogoutIcon, MoonIcon, SunIcon } from "@/components/icons";

export interface DockItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  href?: string;
  onClick?: () => void;
}

interface MedixNavProps {
  portalLabel: string;
  userName?: string;
  onLogout?: () => void;
  onQrClick?: () => void;
  dockItems: DockItem[];
  dockBadge?: string | number;
}

export function MedixNav({
  portalLabel,
  userName,
  onLogout,
  dockItems,
  dockBadge,
}: MedixNavProps) {
  const [dark, setDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("medix_theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    const theme = next ? "dark" : "light";
    localStorage.setItem("medix_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }

  const initials = userName
    ? userName
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
    : "M";

  return (
    <>
      {/* Ultra-minimal Floating Top Elements (visitors.now style) */}
      <header className="pointer-events-none sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="pointer-events-auto flex items-center gap-3">
            <Link
              href="/"
              aria-label="Medix الرئيسية"
              className="flex items-center text-ink"
            >
              <span className="inline-block h-6 w-6 rounded-full border-[5px] border-ink" />
            </Link>
            <span className="h-2.5 w-2.5 rounded-full bg-ok" title="متصل" />
            <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/90 px-3 py-1 text-xs font-bold text-ink shadow-xs backdrop-blur-sm">
              <span>{portalLabel}</span>
              <ChevronsUpDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            </div>
          </div>

          <div className="pointer-events-auto relative flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
              title={dark ? "الوضع النهاري" : "الوضع الليلي"}
              className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface/90 text-ink shadow-xs backdrop-blur-sm transition-colors hover:border-signal-strong hover:bg-signal-tint"
            >
              {dark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            </button>

            {userName && (
              <>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  title={userName}
                  aria-label="قائمة الحساب"
                  className="grid h-9 w-9 place-items-center rounded-full bg-signal-tint text-xs font-extrabold text-signal-ink ring-1 ring-signal shadow-xs"
                >
                  {initials}
                </button>
                {menuOpen && onLogout && (
                  <div className="absolute top-11 left-0 w-44 rounded-2xl border border-line bg-surface p-2 shadow-lg">
                    <div className="truncate px-2.5 py-1.5 text-xs font-bold text-ink">{userName}</div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-danger hover:bg-red-50"
                    >
                      <LogoutIcon size="small" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Floating Bottom Dock */}
      <nav
        aria-label="التنقل السريع"
        className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2"
      >
        <div className="flex items-center gap-1 rounded-full border border-dock-line bg-dock/95 px-2.5 py-1.5 text-dock-muted shadow-[0_24px_48px_-20px_rgba(20,20,20,0.22)] backdrop-blur-md">
          {dockItems.map((item) => {
            const cls = `relative grid h-10 w-10 place-items-center rounded-full transition-colors duration-150 ${
              item.active
                ? "bg-signal-tint text-signal-ink"
                : "text-dock-muted hover:bg-dock-elev hover:text-dock-fg"
            }`;
            if (item.href) {
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-label={item.label}
                  title={item.label}
                  className={cls}
                >
                  {item.icon}
                </Link>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-label={item.label}
                title={item.label}
                className={cls}
              >
                {item.icon}
              </button>
            );
          })}
          {dockBadge !== undefined && (
            <div className="mr-1 flex items-center gap-1.5 border-r border-dock-line pr-2.5 pl-1.5 text-xs font-bold text-dock-fg">
              <span className="h-2 w-2 rounded-full bg-signal-strong" />
              <span className="font-[family-name:var(--font-figtree)]">{dockBadge}</span>
            </div>
          )}
        </div>
      </nav>
    </>
  );
}
