"use client";

import type { CSSProperties, SVGProps } from "react";
import {
  Activity,
  Calendar,
  Chart,
  CloseSquare,
  Danger,
  Discovery,
  Document,
  Heart,
  Hide,
  Home,
  Lock,
  Logout,
  Plus,
  Scan,
  Search,
  ShieldDone,
  Show,
  TickSquare,
  User,
  TwoUsers,
  Voice,
  type IconProps,
} from "react-iconly";

/* ═══════════════════════════════════════════════════════════════
   ICON SYSTEM — MEDIX (based on Takweed Iconly v2 Pack)
   - Primary Pack: Iconly v2 (Approved sets: "curved" | "broken")
   - Default Style: "curved"
   ═══════════════════════════════════════════════════════════════ */

export type MedixIconSet = "curved" | "broken";

export interface MedixIconProps extends Omit<IconProps, "set"> {
  set?: MedixIconSet;
  className?: string;
  style?: CSSProperties;
}

function createIconlyWrapper(Comp: React.FC<IconProps>) {
  return function MedixIcon({
    set = "curved",
    primaryColor = "currentColor",
    size = "small",
    className,
    style,
    ...props
  }: MedixIconProps) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${className || ""}`}
        style={style}
        aria-hidden="true"
      >
        <Comp set={set} primaryColor={primaryColor} size={size} {...props} />
      </span>
    );
  };
}

export const HomeIcon = createIconlyWrapper(Home);
export const HeartIcon = createIconlyWrapper(Heart);
export const ActivityIcon = createIconlyWrapper(Activity);
export const DocumentIcon = createIconlyWrapper(Document);
export const ShieldDoneIcon = createIconlyWrapper(ShieldDone);
export const SearchIcon = createIconlyWrapper(Search);
export const UserIcon = createIconlyWrapper(User);
export const UsersIcon = createIconlyWrapper(TwoUsers);
export const VoiceIcon = createIconlyWrapper(Voice);
export const ScanIcon = createIconlyWrapper(Scan);
export const ChartIcon = createIconlyWrapper(Chart);
export const DangerIcon = createIconlyWrapper(Danger);
export const TickSquareIcon = createIconlyWrapper(TickSquare);
export const LogoutIcon = createIconlyWrapper(Logout);
export const CalendarIcon = createIconlyWrapper(Calendar);
export const PlusIcon = createIconlyWrapper(Plus);
export const ShowIcon = createIconlyWrapper(Show);
export const HideIcon = createIconlyWrapper(Hide);
export const CloseIcon = createIconlyWrapper(CloseSquare);
export const LockIcon = createIconlyWrapper(Lock);
export const DiscoveryIcon = createIconlyWrapper(Discovery);

type SVGType = SVGProps<SVGSVGElement>;

export function SparkIcon(p: SVGType) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
      <path d="M12 2.4l1.9 6.3 6.3 1.9-6.3 1.9L12 18.8l-1.9-6.3L3.8 10.6l6.3-1.9L12 2.4Z" />
    </svg>
  );
}

export function SunIcon(p: SVGType) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

export function MoonIcon(p: SVGType) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

export function ChevronUpDownIcon(p: SVGType) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </svg>
  );
}

export function SidebarIcon(p: SVGType) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M15 3v18" />
    </svg>
  );
}

export function BellIcon(p: SVGType) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function SettingsIcon(p: SVGType) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
