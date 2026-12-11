function Bone({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-field-2/70 ${className}`} />;
}

function PortalShellSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div dir="rtl" className="flex min-h-screen bg-bg-soft text-ink">
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-[280px] md:shrink-0 md:flex-col">
        <div className="mt-2.5 flex items-center justify-between px-3.5 py-2">
          <Bone className="h-6 w-6 rounded-lg" />
          <Bone className="h-7 w-7 rounded-lg" />
        </div>

        <div className="flex-1 space-y-5 px-3 py-3">
          <div className="space-y-2">
            <Bone className="h-3 w-16 rounded-md" />
            <Bone className="h-9 w-full" />
            <Bone className="h-9 w-full" />
            <Bone className="h-9 w-full" />
            <Bone className="h-9 w-full" />
          </div>
          <div className="space-y-2">
            <Bone className="h-3 w-20 rounded-md" />
            <Bone className="h-9 w-full" />
            <Bone className="h-9 w-full" />
          </div>
        </div>

        <div className="space-y-2 p-3">
          <Bone className="h-9 w-full" />
          <Bone className="h-9 w-full" />
          <Bone className="h-11 w-full rounded-xl" />
        </div>
      </aside>

      {/* Main Embraced Canvas Skeleton */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-bg md:my-2.5 md:ml-2.5 md:h-[calc(100vh-1.25rem)] md:rounded-2xl md:border md:border-line/40">
        <div className="hidden h-11 items-center gap-2 px-4 md:flex">
          <Bone className="h-6 w-6 rounded-lg" />
          <span className="h-3.5 w-px bg-line/60" />
          <Bone className="h-3.5 w-36 rounded-md" />
        </div>
        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-8">{children}</div>
      </div>
    </div>
  );
}

export function PatientPortalSkeleton() {
  return (
    <PortalShellSkeleton>
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-12">
        {/* Profile Sidebar Column */}
        <div className="space-y-4 lg:col-span-5">
          <Bone className="h-12 w-12 rounded-full" />
          <div className="space-y-2">
            <Bone className="h-5 w-44" />
            <Bone className="h-3.5 w-28" />
          </div>
          <div className="flex gap-2">
            <Bone className="h-6 w-16 rounded-lg" />
            <Bone className="h-6 w-14 rounded-lg" />
            <Bone className="h-6 w-20 rounded-lg" />
          </div>
          <Bone className="h-7 w-56 rounded-xl" />

          <div className="grid grid-cols-3 gap-3 border-y border-line py-3">
            <div className="space-y-1.5">
              <Bone className="h-3 w-16" />
              <Bone className="h-4 w-12" />
            </div>
            <div className="space-y-1.5">
              <Bone className="h-3 w-14" />
              <Bone className="h-4 w-8" />
            </div>
            <div className="space-y-1.5">
              <Bone className="h-3 w-12" />
              <Bone className="h-4 w-14" />
            </div>
          </div>

          {/* Heatmap Skeleton */}
          <Bone className="h-32 w-full rounded-2xl" />

          {/* Patient Chat Skeleton */}
          <Bone className="h-[380px] w-full rounded-2xl" />
        </div>

        {/* Timeline Column */}
        <div className="space-y-4 lg:col-span-7">
          <Bone className="h-8 w-36 rounded-full" />
          <Bone className="h-40 w-full rounded-2xl" />
          <Bone className="h-36 w-full rounded-2xl" />
          <Bone className="h-32 w-full rounded-2xl" />
          <Bone className="h-28 w-full rounded-2xl" />
        </div>
      </div>
    </PortalShellSkeleton>
  );
}

export function DoctorPortalSkeleton() {
  return (
    <PortalShellSkeleton>
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Bone className="h-28 w-full rounded-2xl" />
          <Bone className="h-28 w-full rounded-2xl" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Bone className="h-44 w-full rounded-2xl" />
          <Bone className="h-44 w-full rounded-2xl" />
          <Bone className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    </PortalShellSkeleton>
  );
}
