"use client";

const BARS = [
  { h: "h-12 sm:h-16", accent: false },
  { h: "h-20 sm:h-28", accent: false },
  { h: "h-16 sm:h-20", accent: false },
  { h: "h-28 sm:h-36", accent: false },
  { h: "h-20 sm:h-24", accent: false },
  { h: "h-32 sm:h-44", accent: true },
  { h: "h-24 sm:h-32", accent: false },
  { h: "h-36 sm:h-48", accent: true },
  { h: "h-24 sm:h-32", accent: false },
  { h: "h-32 sm:h-44", accent: true },
  { h: "h-20 sm:h-24", accent: false },
  { h: "h-28 sm:h-36", accent: false },
  { h: "h-16 sm:h-20", accent: false },
  { h: "h-20 sm:h-28", accent: false },
  { h: "h-12 sm:h-16", accent: false },
];

export function TesserMosaicWalker() {
  return (
    <div
      className="relative mx-auto max-w-[1200px] px-4 pt-14 pb-0 select-none pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* VocaBridge acoustic waveform pattern */}
      <div className="relative flex items-end justify-center gap-2 sm:gap-3.5 h-[170px] sm:h-[220px]">
        {BARS.map((bar, i) => (
          <div
            key={i}
            className={`${bar.h} flex-1 max-w-[38px] transition-opacity duration-300 ${
              bar.accent
                ? "tesser-tile-accent shadow-[0_0_32px_rgba(245,251,195,0.25)] animate-pulse motion-reduce:animate-none"
                : i % 2 === 0
                ? "tesser-tile"
                : "tesser-tile-dim"
            }`}
            style={{ animationDelay: `${(i % 5) * 180}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
