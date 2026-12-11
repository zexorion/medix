interface ProgressiveBlurProps {
  position?: "top" | "bottom";
  heightClassName?: string;
  className?: string;
}

const BLUR_LAYERS = [
  { blur: 1, start: 0, mid: 25, end: 50 },
  { blur: 2, start: 18, mid: 42, end: 68 },
  { blur: 4, start: 35, mid: 60, end: 85 },
  { blur: 8, start: 52, mid: 78, end: 98 },
  { blur: 14, start: 70, mid: 92, end: 100 },
];

export function ProgressiveBlur({
  position = "bottom",
  heightClassName = "h-16",
  className = "",
}: ProgressiveBlurProps) {
  const dir = position === "bottom" ? "to bottom" : "to top";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute right-0 left-0 z-20 ${
        position === "bottom" ? "bottom-0" : "top-0"
      } ${heightClassName} ${className}`}
    >
      {BLUR_LAYERS.map((layer, idx) => {
        const mask = `linear-gradient(${dir}, transparent ${layer.start}%, black ${layer.mid}%, black ${layer.end}%)`;
        return (
          <div
            key={idx}
            className="absolute inset-0"
            style={{
              backdropFilter: `blur(${layer.blur}px)`,
              WebkitBackdropFilter: `blur(${layer.blur}px)`,
              maskImage: mask,
              WebkitMaskImage: mask,
            }}
          />
        );
      })}
      <div
        className={`absolute inset-0 ${
          position === "bottom"
            ? "bg-gradient-to-b from-transparent via-bg/20 to-bg/75"
            : "bg-gradient-to-t from-transparent via-bg/20 to-bg/75"
        }`}
      />
    </div>
  );
}
