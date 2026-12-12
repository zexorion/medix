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

export function CameraIcon(p: SVGType) {
  return (
    <svg fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true" {...p}>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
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

export function MedixLogo(p: SVGType) {
  return (
    <svg viewBox="80 80 240 240" fill="none" aria-hidden="true" {...p}>
      <path d="M235.619 119.292L235.446 119.466C225.593 129.224 212.722 134.105 199.854 134.106C186.908 134.105 173.963 129.168 164.09 119.294C157.937 113.141 149.815 110.065 141.695 110.065C133.57 110.065 125.449 113.141 119.297 119.293C113.145 125.444 110.067 133.568 110.069 141.691C110.067 149.813 113.145 157.933 119.299 164.086L148.38 193.168C154.563 199.351 162.668 202.446 170.777 202.449C178.877 202.449 186.988 199.355 193.173 193.17C203.048 183.295 215.992 178.356 228.937 178.357C249.008 178.357 259.062 187.53 271.385 199.853L293.781 222.249C303.626 232.094 308.547 245.059 308.545 258.015C308.544 270.969 303.624 283.937 293.782 293.779C283.938 303.623 270.972 308.541 258.019 308.541C245.059 308.546 232.098 303.621 222.253 293.776C216.071 287.595 207.96 284.501 199.856 284.499C191.752 284.503 183.643 287.594 177.456 293.781L177.265 293.969C167.449 303.684 154.565 308.545 141.693 308.544C128.735 308.544 115.768 303.621 105.925 293.779C96.0836 283.937 91.1649 270.974 91.1663 258.018C91.1628 245.057 96.0877 232.092 105.927 222.252L134.51 193.67L147.876 207.036L119.293 235.618C113.141 241.77 110.065 249.892 110.067 258.019C110.07 266.141 113.143 274.261 119.293 280.411C125.446 286.564 133.57 289.641 141.692 289.644C149.815 289.642 157.937 286.566 164.089 280.414L164.283 280.227C174.131 270.478 186.992 265.6 199.854 265.6C212.799 265.598 225.748 270.535 235.621 280.408C241.774 286.562 249.894 289.64 258.017 289.638C266.139 289.64 274.263 286.562 280.414 280.411C286.566 274.259 289.642 266.137 289.642 258.012C289.642 249.892 286.566 241.77 280.413 235.617L251.298 206.502C245.114 200.339 237.026 197.258 228.937 197.258C220.83 197.258 212.726 200.351 206.541 206.537C196.666 216.412 183.719 221.347 170.772 221.348C151.541 221.349 141.026 212.55 128.328 199.851L105.931 177.454C96.0877 167.611 91.1628 154.65 91.1656 141.688C91.1642 128.733 96.0842 115.769 105.929 105.925C115.77 96.0835 128.739 91.1642 141.695 91.1655C154.653 91.1655 167.615 96.0835 177.458 105.926C183.642 112.11 191.75 115.205 199.851 115.204C207.961 115.202 216.062 112.11 222.25 105.923L222.253 105.926L222.424 105.755C232.246 96.029 245.137 91.1607 258.019 91.1655C270.976 91.1621 283.937 96.0835 293.779 105.925C303.621 115.768 308.547 128.733 308.545 141.692C308.544 154.65 303.625 167.612 293.782 177.455L266.143 205.095L252.775 191.727L280.415 164.088C286.567 157.936 289.642 149.815 289.644 141.692C289.642 133.569 286.565 125.446 280.411 119.292C274.261 113.142 266.141 110.069 258.019 110.067C249.892 110.065 241.771 113.14 235.619 119.292Z" fill="currentColor"/>
    </svg>
  );
}
