"use client";

import { ProgressiveBlur } from "@/components/ProgressiveBlur";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { motionTokens } from "@/lib/motion-tokens";
import {
  BellIcon,
  ChevronUpDownIcon,
  LogoutIcon,
  MedixLogo,
  MoonIcon,
  ScanIcon,
  SearchIcon,
  SettingsIcon,
  SidebarIcon,
  SunIcon,
} from "@/components/icons";

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  badge?: string | number;
  href?: string;
  onClick?: () => void;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export interface NavAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

export interface SearchRecordItem {
  id: string;
  title: string;
  subtitle?: string;
  category: string;
  onSelect: () => void;
}

function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

function matchesSearch(haystack: string, query: string): boolean {
  const normHaystack = normalizeSearch(haystack);
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  return terms.every((t) => normHaystack.includes(t));
}

export interface NavNotification {
  id: string;
  title: string;
  body: string;
  time?: string;
  type?: "info" | "warning" | "danger" | "success";
  unread?: boolean;
  onClick?: () => void;
}

export type DockItem = NavItem;

interface MedixNavProps {
  portalLabel: string;
  userName?: string;
  userSubtitle?: string;
  onLogout?: () => void;
  onQrClick?: () => void;
  primaryAction?: NavAction;
  sections?: NavSection[];
  navItems?: NavItem[];
  dockItems?: NavItem[];
  mobileItems?: NavItem[];
  searchRecords?: SearchRecordItem[];
  dockBadge?: string | number;
  notifications?: NavNotification[];
  onMarkAllRead?: () => void;
  children?: React.ReactNode;
}

export function MedixNav({
  portalLabel,
  userName,
  userSubtitle,
  onLogout,
  onQrClick,
  primaryAction,
  sections,
  navItems,
  dockItems,
  mobileItems,
  searchRecords,
  notifications,
  onMarkAllRead,
  children,
}: MedixNavProps) {
  const [dark, setDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [isResizing, setIsResizing] = useState(false);
  const [railY, setRailY] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const accountRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [scrollEdges, setScrollEdges] = useState({ top: false, bottom: false });

  const updateScrollEdges = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const top = el.scrollTop > 4;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight > 4;
    setScrollEdges((prev) =>
      prev.top === top && prev.bottom === bottom ? prev : { top, bottom }
    );
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = 0;
    updateScrollEdges();
  }, [portalLabel, updateScrollEdges]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    updateScrollEdges();
    const observer = new ResizeObserver(updateScrollEdges);
    observer.observe(el);
    if (el.firstElementChild) {
      observer.observe(el.firstElementChild);
    }
    return () => observer.disconnect();
  }, [updateScrollEdges, portalLabel, children]);

  const toggleSection = (key: string) => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (!menuOpen && !notifOpen && !settingsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuOpen && accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setNotifOpen(false);
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, notifOpen, settingsOpen]);

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleteError("");
    setDeleting(true);
    try {
      const resp = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || "تعذر حذف الحساب");
      }
      localStorage.removeItem("medix_user");
      window.location.assign("/");
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
      setDeleting(false);
    }
  }

  const startResizing = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const railRect = e.currentTarget.getBoundingClientRect();
    setIsResizing(true);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "ew-resize";

    const onMouseMove = (moveEvent: MouseEvent) => {
      const rawY = moveEvent.clientY - railRect.top;
      const clampedY = Math.min(Math.max(rawY, 80), Math.max(80, railRect.height - 80));
      setRailY(clampedY);
      // RTL: sidebar is anchored on the right edge
      const newWidth = window.innerWidth - moveEvent.clientX;
      if (newWidth < 140) {
        setIsCollapsed(true);
      } else {
        setIsCollapsed(false);
        setSidebarWidth(Math.min(Math.max(newWidth, 210), 380));
      }
    };

    const onMouseUp = () => {
      setIsResizing(false);
      setRailY(null);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("medix_theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCollapsed(false);
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape" && searchOpen) {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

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

  const resolvedSections: NavSection[] =
    sections ??
    (navItems || dockItems ? [{ items: navItems ?? dockItems ?? [] }] : []);

  const filteredSections = searchQuery.trim()
    ? resolvedSections
        .map((s) => ({
          ...s,
          items: s.items.filter((i) => matchesSearch(i.label, searchQuery)),
        }))
        .filter((s) => s.items.length > 0)
    : resolvedSections;

  const matchedRecords =
    searchQuery.trim() && searchRecords
      ? searchRecords
          .filter((r) =>
            matchesSearch(`${r.title} ${r.subtitle || ""} ${r.category}`, searchQuery)
          )
          .slice(0, 6)
      : [];

  const resolvedPrimaryAction: NavAction | undefined =
    primaryAction ??
    (onQrClick
      ? {
          label: "مشاركة QR مؤقت",
          icon: <ScanIcon size="small" />,
          onClick: onQrClick,
        }
      : undefined);

  const resolvedMobileItems =
    mobileItems ?? resolvedSections.flatMap((s) => s.items).slice(0, 5);

  const renderNavItem = (item: NavItem) => {
    const cls = `group relative flex w-full items-center ${
      isCollapsed ? "justify-center px-2" : "justify-between px-2.5"
    } gap-2.5 rounded-xl py-2 text-[13px] font-semibold transition-colors duration-150 ${
      item.active
        ? "bg-surface text-ink"
        : "text-body hover:bg-surface/50 hover:text-ink"
    }`;

    const content = (
      <>
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`shrink-0 transition-colors ${
              item.active ? "text-ink" : "text-muted group-hover:text-ink"
            }`}
          >
            {item.icon}
          </span>
          {!isCollapsed && <span className="truncate">{item.label}</span>}
        </span>
        {!isCollapsed && item.badge !== undefined && (
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 font-[family-name:var(--font-figtree)] text-[11px] font-bold ${
              item.active
                ? "bg-field-2 text-ink"
                : "bg-surface/60 text-muted"
            }`}
          >
            {item.badge}
          </span>
        )}
      </>
    );

    const tooltip = isCollapsed && hoveredId === item.id && (
      <div className="pointer-events-none absolute top-1/2 right-full z-50 mr-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-line/60 bg-surface px-2.5 py-1 text-xs font-semibold text-ink shadow-lg">
        {item.label}
      </div>
    );

    if (item.href) {
      return (
        <div
          key={item.id}
          className="relative"
          onMouseEnter={() => setHoveredId(item.id)}
          onMouseLeave={() => setHoveredId(null)}
        >
          <Link href={item.href} className={cls}>
            {content}
          </Link>
          {tooltip}
        </div>
      );
    }

    return (
      <div
        key={item.id}
        className="relative"
        onMouseEnter={() => setHoveredId(item.id)}
        onMouseLeave={() => setHoveredId(null)}
      >
        <button type="button" onClick={item.onClick} className={cls}>
          {content}
        </button>
        {tooltip}
      </div>
    );
  };

  // Fallback header-only mode (for standalone pages without children)
  if (!children) {
    return (
      <header className="sticky top-0 z-30 border-b border-line/50 bg-bg-soft/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="flex items-center gap-2 text-ink">
              <MedixLogo className="h-6 w-6 text-signal-strong" />
              <span className="font-[family-name:var(--font-figtree)] text-sm font-extrabold">
                Medix
              </span>
            </Link>
            <span className="text-xs text-muted">/ {portalLabel}</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-field hover:text-ink"
          >
            {dark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
          </button>
        </div>
      </header>
    );
  }

  return (
    <div className="min-h-screen bg-field md:flex">
      {/* ── Desktop Inset Sidebar (Animated + Resizable) ── */}
      <motion.aside
        initial={false}
        animate={{
          width: isCollapsed ? 0 : sidebarWidth,
          opacity: isCollapsed ? 0 : 1,
        }}
        transition={
          isResizing
            ? { duration: 0 }
            : { duration: motionTokens.duration.standard, ease: motionTokens.ease.enter }
        }
        className={`hidden md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:overflow-hidden ${
          isCollapsed ? "md:pointer-events-none" : ""
        }`}
      >
        <div style={{ width: sidebarWidth }} className="flex h-full shrink-0 flex-col">
        {/* Top Row: Brand Logo on right + Search icon on left (aligned with canvas top trigger) */}
        <div className="mt-2.5 flex items-center justify-between px-3.5 py-2">
          <Link
            href="/"
            aria-label="Medix الرئيسية"
            className="flex h-7 items-center text-signal-strong transition-opacity hover:opacity-80"
          >
            <MedixLogo className="h-5 w-5" />
          </Link>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              if (searchOpen) setSearchQuery("");
            }}
            aria-label="بحث في القائمة"
            title="بحث"
            className={`grid h-7 w-7 place-items-center rounded-lg transition-colors ${
              searchOpen
                ? "bg-surface text-ink"
                : "text-muted hover:bg-surface/80 hover:text-ink"
            }`}
          >
            <SearchIcon size="small" />
          </button>
        </div>

        {/* Inline Quick Search Input when Search icon is toggled */}
        <AnimatePresence initial={false}>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: motionTokens.ease.enter }}
              className="overflow-hidden px-3"
            >
              <div className="pt-0.5 pb-2.5">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث في القائمة..."
                  autoFocus
                  style={{ outline: "none" }}
                  className="w-full rounded-xl border border-transparent bg-surface/85 px-3 py-2 text-xs text-ink placeholder:text-muted transition-colors focus:border-line/70 focus:bg-surface"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Navigation Sections */}
        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-1">
          {filteredSections.map((section, idx) => {
            const secKey = section.title || String(idx);
            const isSecCollapsed = !searchQuery.trim() && Boolean(collapsedSections[secKey]);
            return (
              <div key={secKey} className="space-y-1">
                {!isCollapsed && section.title && (
                  <button
                    type="button"
                    onClick={() => toggleSection(secKey)}
                    aria-expanded={!isSecCollapsed}
                    className="group flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-[11px] font-bold text-muted transition-colors hover:text-ink"
                  >
                    <span>{section.title}</span>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isSecCollapsed ? "rotate-90" : "rotate-0"
                      }`}
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                )}
                <div
                  className={`grid transition-all duration-200 ease-out ${
                    isSecCollapsed
                      ? "pointer-events-none grid-rows-[0fr] opacity-0"
                      : "grid-rows-[1fr] opacity-100"
                  }`}
                >
                  <nav className="space-y-0.5 overflow-hidden">
                    {section.items.map(renderNavItem)}
                  </nav>
                </div>
              </div>
            );
          })}

          {!isCollapsed && matchedRecords.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-bold text-muted">
                نتائج السجل
              </div>
              <div className="space-y-0.5">
                {matchedRecords.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={rec.onSelect}
                    className="group flex w-full flex-col rounded-xl px-2.5 py-2 text-right transition-colors hover:bg-surface/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-ink">
                        {rec.title}
                      </span>
                      <span className="shrink-0 rounded-full bg-field-2/70 px-1.5 py-0.5 text-[10px] font-bold text-muted">
                        {rec.category}
                      </span>
                    </div>
                    {rec.subtitle && (
                      <span className="truncate text-[11px] text-muted">
                        {rec.subtitle}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isCollapsed &&
            searchQuery.trim() &&
            filteredSections.length === 0 &&
            matchedRecords.length === 0 && (
              <div className="px-2.5 py-4 text-center text-xs text-muted">
                لا توجد نتائج مطابقة لـ &ldquo;{searchQuery.trim()}&rdquo;
              </div>
            )}
        </div>

        {/* ── Bottom Section (Takweed-Old Style): Notifications + Expandable Account Card ── */}
        <div className="mt-auto border-t border-line/25 p-2.5 space-y-1.5">
          {/* Notifications Row */}
          <div
            className="relative"
            onMouseEnter={() => setHoveredId("__notif")}
            onMouseLeave={() => setHoveredId(null)}
          >
            <button
              type="button"
              onClick={() => {
                setNotifOpen(true);
                setMenuOpen(false);
              }}
              className={`group flex w-full items-center ${
                isCollapsed ? "justify-center px-2" : "justify-between px-2.5"
              } gap-2.5 rounded-xl py-2 text-[13px] font-semibold text-body transition-colors hover:bg-surface/60 hover:text-ink`}
            >
              <span className="flex items-center gap-2.5">
                <BellIcon className="h-[18px] w-[18px] shrink-0 text-muted group-hover:text-ink" />
                {!isCollapsed && <span>الإشعارات</span>}
              </span>
              {!isCollapsed &&
                notifications &&
                notifications.filter((n) => n.unread !== false).length > 0 && (
                  <span className="min-w-[22px] rounded-full bg-signal px-1.5 py-0.5 text-center font-[family-name:var(--font-figtree)] text-[11px] font-extrabold leading-tight text-[#171717]">
                    {notifications.filter((n) => n.unread !== false).length}
                  </span>
                )}
            </button>
            {isCollapsed && hoveredId === "__notif" && (
              <div className="pointer-events-none absolute top-1/2 right-full z-50 mr-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-line/60 bg-surface px-2.5 py-1 text-xs font-semibold text-ink shadow-lg">
                الإشعارات
              </div>
            )}
          </div>

          {/* Primary Action (QR Share) — right below Notifications, near Account */}
          {resolvedPrimaryAction && (
            <button
              type="button"
              onClick={resolvedPrimaryAction.onClick}
              title={resolvedPrimaryAction.label}
              className={`group flex w-full items-center ${
                isCollapsed ? "justify-center px-2" : "gap-2.5 px-2.5"
              } rounded-xl bg-surface/80 py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-surface`}
            >
              <span className="shrink-0 text-muted transition-colors group-hover:text-ink">
                {resolvedPrimaryAction.icon}
              </span>
              {!isCollapsed && (
                <span className="truncate">{resolvedPrimaryAction.label}</span>
              )}
            </button>
          )}

          {/* Account Menu: Collapsed Popover OR Expanded Upward Smooth Grid Card */}
          {userName && (
            <div ref={accountRef} className="relative w-full">
              {isCollapsed ? (
                <div className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    title={userName}
                    className="grid h-9 w-9 place-items-center rounded-xl border border-signal/30 bg-signal-tint text-xs font-extrabold text-signal-ink transition-colors hover:border-signal-strong"
                  >
                    {initials}
                  </button>

                  {menuOpen && (
                    <div className="absolute right-full bottom-0 z-50 mr-3 flex w-52 flex-col gap-1 rounded-xl border border-line/70 bg-surface p-2 text-right shadow-xl">
                      <div className="border-b border-line/50 px-2.5 py-1.5">
                        <div className="truncate text-xs font-bold text-ink">{userName}</div>
                        {userSubtitle && (
                          <div className="truncate text-[11px] text-muted">
                            {userSubtitle}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-body transition-colors hover:bg-field hover:text-ink"
                      >
                        {dark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
                        <span>{dark ? "الوضع النهاري" : "الوضع الليلي"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setConfirmDeleteOpen(false);
                          setDeletePassword("");
                          setDeleteError("");
                          setSettingsOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-body transition-colors hover:bg-field hover:text-ink"
                      >
                        <SettingsIcon className="h-4 w-4" />
                        <span>الإعدادات</span>
                      </button>
                      {onLogout && (
                        <>
                          <div className="my-0.5 border-t border-line/50" />
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onLogout();
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-danger transition-colors hover:bg-red-500/10"
                          >
                            <LogoutIcon size="small" />
                            <span>تسجيل الخروج</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full overflow-hidden rounded-xl bg-surface/65 text-ink transition-all duration-300">
                  {/* Upward Smooth Grid Expansion */}
                  <div
                    className={`grid transition-all duration-300 ease-in-out ${
                      menuOpen
                        ? "pointer-events-auto grid-rows-[1fr] opacity-100"
                        : "pointer-events-none invisible grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="space-y-0.5 overflow-hidden border-b border-line/25 p-1.5">
                      <button
                        type="button"
                        onClick={toggleTheme}
                        className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-body transition-colors hover:bg-field hover:text-ink"
                      >
                        {dark ? (
                          <SunIcon className="h-4 w-4 text-muted group-hover:text-ink" />
                        ) : (
                          <MoonIcon className="h-4 w-4 text-muted group-hover:text-ink" />
                        )}
                        <span>{dark ? "الوضع النهاري" : "الوضع الليلي"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setConfirmDeleteOpen(false);
                          setDeletePassword("");
                          setDeleteError("");
                          setSettingsOpen(true);
                        }}
                        className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-body transition-colors hover:bg-field hover:text-ink"
                      >
                        <SettingsIcon className="h-4 w-4 text-muted group-hover:text-ink" />
                        <span>الإعدادات</span>
                      </button>

                      {onLogout && (
                        <>
                          <div className="my-1 border-t border-line/40" />
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onLogout();
                            }}
                            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-danger transition-colors hover:bg-red-500/10"
                          >
                            <LogoutIcon size="small" />
                            <span>تسجيل الخروج</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Fixed Main Account Trigger */}
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    className="flex w-full items-center justify-between gap-2 p-2.5 text-right transition-colors hover:bg-field/60"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-field-2 text-xs font-extrabold text-ink">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-ink">{userName}</div>
                        {userSubtitle && (
                          <div className="truncate text-[11px] text-muted">
                            {userSubtitle}
                          </div>
                        )}
                      </div>
                    </div>
                    <ChevronUpDownIcon className="h-4 w-4 shrink-0 text-muted" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        </div>
      </motion.aside>

      {/* ── Drag-to-Resize Handle (bounded to canvas height, glow + tooltip follow cursor) ── */}
      {!isCollapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="تغيير عرض القائمة الجانبية"
          onMouseDown={startResizing}
          onDoubleClick={() => setSidebarWidth(280)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const rawY = e.clientY - rect.top;
            const clampedY = Math.min(Math.max(rawY, 80), Math.max(80, rect.height - 80));
            setRailY(clampedY);
          }}
          onMouseLeave={() => {
            if (!isResizing) setRailY(null);
          }}
          className="relative z-20 -mx-1.5 hidden w-3 shrink-0 cursor-ew-resize items-center justify-center overflow-visible select-none md:my-2.5 md:flex md:h-[calc(100vh-1.25rem)]"
        >
          {(railY !== null || isResizing) && (
            <div
              style={{ top: railY ?? "50%", transform: "translateY(-50%)" }}
              className="pointer-events-none absolute left-1/2 flex -translate-x-1/2 items-center"
            >
              <div
                className={`h-36 w-[2px] rounded-full bg-gradient-to-b from-transparent via-signal to-transparent transition-opacity duration-150 ${
                  isResizing ? "opacity-100" : "opacity-85"
                }`}
              />
              {!isResizing && (
                <div className="absolute right-3 whitespace-nowrap rounded-lg border border-line/50 bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink shadow-md">
                  اسحب لتغيير العرض
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Mobile Compact Top Header ── */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line/40 bg-bg-soft/85 px-4 py-2.5 backdrop-blur-md md:hidden">
        <div className="flex items-center gap-2">
          <Link href="/" aria-label="Medix الرئيسية" className="flex items-center text-signal-strong">
            <MedixLogo className="h-6 w-6" />
          </Link>
          <span className="rounded-full bg-field px-2 py-0.5 text-[11px] font-bold text-muted">
            {portalLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-field hover:text-ink"
          >
            {dark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
          </button>
          {userName && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
              className="grid h-8 w-8 place-items-center rounded-lg bg-signal-tint text-xs font-extrabold text-signal-ink"
            >
              {initials}
            </button>
          )}
        </div>
      </header>

      {/* ── Main Content Area (Embraced Rounded Canvas) ── */}
      <div
        className={`relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-bg md:my-2.5 md:ml-2.5 md:h-[calc(100vh-1.25rem)] md:rounded-2xl md:border md:border-line/40 md:shadow-[0_1px_3px_rgba(0,0,0,0.03)] ${
          isCollapsed ? "md:mr-2.5" : ""
        }`}
      >
        {/* Top Progressive Fog + Blur (fades in smoothly only when scrolled) */}
        <ProgressiveBlur
          position="top"
          heightClassName="h-16"
          className={`!z-20 hidden transition-opacity duration-200 md:block ${
            scrollEdges.top ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Floating Trigger Row (no bar, sits directly on canvas or over soft fog) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 hidden items-center gap-2 px-4 py-2 md:flex">
          <button
            type="button"
            onClick={() => {
              setIsCollapsed((prev) => !prev);
              setMenuOpen(false);
              setSearchOpen(false);
            }}
            aria-label={isCollapsed ? "إظهار القائمة الجانبية" : "إخفاء القائمة الجانبية"}
            title={isCollapsed ? "إظهار القائمة" : "إخفاء القائمة"}
            className="pointer-events-auto grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-field/70 hover:text-ink"
          >
            <SidebarIcon className="h-4 w-4" />
          </button>
          <span className="h-3.5 w-px bg-line/60" />
          <span className="text-xs font-semibold text-muted">{portalLabel}</span>
        </div>

        {/* Scrollable Content Viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={updateScrollEdges}
          className="min-w-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] pt-2 pb-20 md:pt-11 md:pb-10"
        >
          {children}
        </div>

        {/* Bottom Progressive Fog + Blur (visible when more content below) */}
        <ProgressiveBlur
          position="bottom"
          heightClassName="h-16"
          className={`!z-20 hidden transition-opacity duration-200 md:block ${
            scrollEdges.bottom ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>

      {/* ── Mobile Bottom Tab Bar (Facebook-style 4-5 items) ── */}
      {resolvedMobileItems.length > 0 && (
        <nav
          aria-label="التنقل السريع للموبايل"
          className="fixed right-0 bottom-0 left-0 z-40 flex items-stretch justify-around border-t border-line/50 bg-surface/95 px-1 pt-1 pb-1.5 backdrop-blur-md md:hidden"
        >
          {resolvedMobileItems.map((item) => {
            const cls = `flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-bold transition-colors ${
              item.active ? "text-signal-strong" : "text-muted hover:text-ink"
            }`;
            if (item.href) {
              return (
                <Link key={item.id} href={item.href} className={cls}>
                  {item.icon}
                  <span className="max-w-[64px] truncate">{item.label}</span>
                </Link>
              );
            }
            return (
              <button key={item.id} type="button" onClick={item.onClick} className={cls}>
                {item.icon}
                <span className="max-w-[64px] truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
      {/* ── In-App Notifications Drawer (Slide-over Sidebar) ── */}
      <AnimatePresence>
        {notifOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setNotifOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                duration: motionTokens.duration.standard,
                ease: motionTokens.ease.enter,
              }}
              aria-label="مركز الإشعارات"
              className="fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col border-r border-line/50 bg-bg shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-line/40 px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <BellIcon className="h-5 w-5 text-signal-strong" />
                  <div>
                    <h2 className="text-sm font-extrabold text-ink">الإشعارات</h2>
                    <p className="text-[11px] text-muted">
                      متابعة طلبات الموافقة وسجل الوصول الطبي
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {onMarkAllRead &&
                    notifications &&
                    notifications.some((n) => n.unread !== false) && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="rounded-lg px-2 py-1 text-[11px] font-bold text-signal-strong transition-colors hover:bg-signal-tint"
                      >
                        تحديد الكل كمقروء
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label="إغلاق الإشعارات"
                    className="grid h-7 w-7 place-items-center rounded-lg text-sm font-bold text-muted transition-colors hover:bg-field hover:text-ink"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
                {notifications && notifications.length > 0 ? (
                  notifications.map((n) => {
                    const tone =
                      n.type === "danger"
                        ? "border-danger/35 bg-red-50/70"
                        : n.type === "warning"
                          ? "border-orange/35 bg-amber-50/70"
                          : n.type === "success"
                            ? "border-ok/35 bg-emerald-50/70"
                            : "border-signal/35 bg-signal-tint/40";
                    const dot =
                      n.type === "danger"
                        ? "bg-danger"
                        : n.type === "warning"
                          ? "bg-orange"
                          : "bg-signal-strong";
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          n.onClick?.();
                          setNotifOpen(false);
                        }}
                        className={`w-full rounded-xl border px-3 py-2.5 text-right transition-opacity hover:opacity-90 ${tone} ${
                          n.unread === false ? "opacity-70" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-ink">{n.title}</span>
                          {n.unread !== false && (
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted">{n.body}</p>
                        {n.time && (
                          <p dir="ltr" className="mt-1 text-[10px] font-medium text-faint">
                            {n.time}
                          </p>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="rounded-xl border border-line/60 bg-field/50 px-3 py-4 text-center">
                    <p className="text-xs font-bold text-ink">لا توجد إشعارات جديدة</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">
                      ستظهر هنا إشعارات طلبات الموافقة من الأطباء، تنبيهات انتهاء مدة المشاركة، وتحديثات السجل الطبي.
                    </p>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ── Settings Modal (Theme & Remove Account) ── */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          onClick={() => !deleting && setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-5 rounded-2xl border border-line bg-surface p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line/50 pb-3">
              <div className="flex items-center gap-2">
                <SettingsIcon className="h-5 w-5 text-signal-strong" />
                <h2 id="settings-modal-title" className="text-base font-extrabold text-ink">
                  الإعدادات
                </h2>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setSettingsOpen(false)}
                aria-label="إغلاق الإعدادات"
                className="grid h-7 w-7 place-items-center rounded-lg text-sm font-bold text-muted transition-colors hover:bg-field hover:text-ink"
              >
                ✕
              </button>
            </div>

            {/* Theme preference */}
            <div className="flex items-center justify-between rounded-xl border border-line/60 bg-bg-soft p-3.5">
              <div>
                <div className="text-xs font-bold text-ink">المظهر</div>
                <div className="text-[11px] text-muted">
                  {dark ? "الوضع الليلي مفعّل" : "الوضع النهاري مفعّل"}
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition-colors hover:bg-field"
              >
                {dark ? <SunIcon className="h-3.5 w-3.5" /> : <MoonIcon className="h-3.5 w-3.5" />}
                <span>{dark ? "نهاري" : "ليلي"}</span>
              </button>
            </div>

            {/* Danger Zone: Remove Account */}
            <div className="space-y-3 rounded-xl border border-danger/30 bg-red-500/5 p-4">
              <div>
                <h3 className="text-xs font-extrabold text-danger">حذف الحساب نهائياً</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  سيتم مسح حسابك وسجلك الطبي وكافة بياناتك وموافقاتك نهائياً من قاعدة البيانات ولا يمكن التراجع عن ذلك.
                </p>
              </div>

              {!confirmDeleteOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="min-h-[40px] w-full rounded-xl border border-danger/40 bg-surface py-2 text-xs font-bold text-danger transition-colors hover:bg-danger hover:text-white"
                >
                  حذف الحساب
                </button>
              ) : (
                <form onSubmit={handleDeleteAccount} className="space-y-2.5 pt-1">
                  <input
                    type="password"
                    dir="ltr"
                    required
                    aria-label="أدخل كلمة المرور لتأكيد الحذف"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="أدخل كلمة المرور للتأكيد"
                    className="w-full rounded-xl border border-danger/30 bg-surface px-3.5 py-2.5 text-left text-xs text-ink outline-none placeholder:text-right placeholder:text-muted focus:ring-2 focus:ring-danger/30"
                  />
                  {deleteError && (
                    <p role="alert" className="text-[11px] font-semibold text-danger">
                      {deleteError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => {
                        setConfirmDeleteOpen(false);
                        setDeletePassword("");
                        setDeleteError("");
                      }}
                      className="min-h-[38px] flex-1 rounded-xl bg-field py-2 text-xs font-bold text-ink hover:bg-field-2"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={deleting}
                      className="min-h-[38px] flex-1 rounded-xl bg-danger py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      {deleting ? "جاري الحذف..." : "تأكيد الحذف النهائي"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
