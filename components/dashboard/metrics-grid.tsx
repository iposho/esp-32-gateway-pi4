"use client";

import type { ResolvedMetric } from "@/lib/metrics";
import { Metric } from "@/components/ui/metric";
import { cn } from "@/lib/utils";

export function MetricsGrid({
  metrics,
  variant = "default",
  className,
}: {
  metrics: ResolvedMetric[];
  variant?: "default" | "compact" | "detail";
  className?: string;
}) {
  if (metrics.length === 0) return null;

  if (variant === "detail") {
    return (
      <div className={cn("flex flex-col gap-2", className)}>
        {metrics.map((metric) => (
          <div
            key={metric.def.key}
            className="flex items-baseline justify-between gap-4 py-1 text-[17px]"
          >
            <span className="text-[var(--muted)]">{metric.label}</span>
            <span className="shrink-0 text-right font-semibold tabular-nums">
              {metric.formatted}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-x-7 gap-y-5 sm:grid-cols-3",
        className,
      )}
    >
      {metrics.map((metric) => (
        <Metric
          key={metric.def.key}
          size={variant === "compact" ? "sm" : "md"}
          label={metric.label}
          value={metric.formatted}
        />
      ))}
    </div>
  );
}
