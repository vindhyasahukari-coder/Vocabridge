import type { FeatureStatus } from "@/lib/content";

const MAP: Record<FeatureStatus, { label: string; cls: string; dot: string }> = {
  working: {
    label: "Working",
    cls: "badge-working",
    dot: "bg-emerald-500",
  },
  "in-dev": {
    label: "In development",
    cls: "badge-in-dev",
    dot: "bg-amber-500",
  },
  planned: {
    label: "Planned",
    cls: "badge-planned",
    dot: "bg-slate-400",
  },
};

interface Props {
  status: FeatureStatus;
  size?: "sm" | "md";
}

export function StatusBadge({ status, size = "md" }: Props) {
  const { label, cls, dot } = MAP[status];
  const textSize = size === "sm" ? "text-[10px]" : "text-xs";

  return (
    <span
      className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 px-2.5 py-0.5 rounded-full font-medium ${textSize} ${cls}`}
      role="status"
      aria-label={`Feature status: ${label}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
