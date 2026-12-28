"use client";

import { RefreshCw } from "lucide-react";
import { timeAgo } from "@/lib/format";
import { getOtaStatus } from "@/lib/ota";
import { cn } from "@/lib/utils";

/**
 * Статус устройства человеческим языком:
 * «В сети · обновлено только что» / «Нет связи · 3 ч назад» + прогресс обновления прошивки.
 */
export function DeviceStatusBar({
  online,
  lastSeen,
  payload,
  className,
  showSeparator = true,
}: {
  online: boolean;
  lastSeen: string | null;
  payload: Record<string, unknown>;
  className?: string;
  showSeparator?: boolean;
}) {
  const { otaStatus, otaProgress, isOtaActive } = getOtaStatus(payload);
  const otaText =
    otaStatus === "failed"
      ? "Обновление не удалось"
      : otaStatus === "success"
        ? "Прошивка обновлена"
        : isOtaActive
          ? `Обновляется прошивка · ${Math.round(otaProgress)}%`
          : null;

  return (
    <div className={cn("min-w-0", className)}>
      <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[15px] leading-snug">
        {showSeparator && (
          <span
            aria-hidden
            className={cn(
              "size-2 shrink-0 rounded-full",
              online ? "bg-[var(--ok)]" : "bg-[var(--faint)]",
            )}
          />
        )}
        <span
          className={cn(
            "font-semibold",
            online ? "text-[var(--ok)]" : "font-medium text-[var(--muted)]",
          )}
        >
          {online ? "В сети" : "Нет связи"}
        </span>
        <span className="text-[var(--muted)]">
          · {online ? `обновлено ${timeAgo(lastSeen)}` : timeAgo(lastSeen)}
        </span>
      </p>

      {otaText && (
        <div className="mt-2">
          <p
            className={cn(
              "flex items-center gap-1.5 text-[13px] font-semibold",
              otaStatus === "failed" ? "text-[var(--err)]" : "text-[var(--link)]",
            )}
          >
            <RefreshCw
              aria-hidden
              className={cn(
                "size-3",
                isOtaActive && "motion-safe:animate-spin",
              )}
            />
            {otaText}
          </p>
          {isOtaActive && (
            <div
              className="mt-1.5 h-[3px] w-full overflow-hidden rounded-full bg-[var(--line-strong)]"
              role="progressbar"
              aria-valuenow={otaProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Прогресс обновления прошивки"
            >
              <div
                className="h-full bg-[var(--btn)] motion-safe:transition-[width] motion-safe:duration-500"
                style={{ width: `${Math.max(0, Math.min(100, otaProgress))}%` }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
