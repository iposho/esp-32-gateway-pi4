"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Metric } from "@/components/ui/metric";
import type { BirdAiUsage } from "@/lib/bird-ai-usage";
import type { BirdScheduleState } from "@/app/api/birdfeeder/schedule/route";
import {
  type BirdSchedule,
  SCHEDULE_PRESETS,
  findPreset,
  parseSchedule,
} from "@/lib/bird-schedule-shared";
import { cn } from "@/lib/utils";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as BirdAiUsage;
};

const scheduleFetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as BirdScheduleState;
};

function usd(v: number | null): string {
  if (v === null) return "—";
  if (v === 0) return "$0";
  if (v >= 1) return `$${v.toFixed(2)}`;
  if (v >= 0.01) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(5)}`;
}

/** Расход модели распознавания птиц — на странице камеры кормушки */
export function BirdAiUsageSection() {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/birdfeeder/usage",
    fetcher,
    { refreshInterval: 60_000 },
  );

  return (
    <div>
      {isLoading && (
        <Loader2 className="size-4 animate-spin text-[var(--muted)]" aria-hidden />
      )}
      {error && (
        <p className="text-base text-[var(--muted)]">
          Не удалось загрузить расход: {(error as Error).message}
        </p>
      )}
      {data && !data.enabled && (
        <p className="text-base leading-relaxed text-[var(--muted)]">
          Выключено: нет AI_GATEWAY_API_KEY. Визиты считает детектор движения
          камеры.
        </p>
      )}

      {data?.enabled && (
        <div>
          {data.model && (
            <p className="mb-4 text-sm text-[var(--muted)]">Модель: {data.model}</p>
          )}
          <div className="grid grid-cols-2 gap-x-7 gap-y-5 sm:grid-cols-3">
            <BudgetTile usage={data} onSaved={() => void mutate()} />
            <Metric
              label="Сегодня"
              value={usd(data.today.spentUsd)}
              note={`${data.today.calls} из ${data.dailyLimit} вызовов`}
            />
            <Metric label="Снимок в среднем" value={usd(data.avgPhotoUsd)} />
            <Metric label="За 7 дней" value={usd(data.last7Usd)} />
            <Metric
              label="За 30 дней"
              value={usd(data.last30Usd)}
              note={
                data.requests30 !== null
                  ? `${data.requests30} вызовов`
                  : undefined
              }
            />
            <Metric
              label="Кредиты команды"
              value={usd(data.balanceUsd)}
              note={`потрачено всего ${usd(data.totalUsedUsd)}`}
            />
          </div>

          <BirdAiScheduleSection />

          <Link
            href="/dashboard/birdfeeder/labels"
            className="group mt-8 flex min-h-11 items-center justify-between gap-4 py-2 text-fg no-underline"
          >
            <span>
              <span className="text-[19px] font-semibold text-[var(--fg)] underline decoration-[color-mix(in_srgb,currentColor_32%,transparent)] underline-offset-[0.25em] group-hover:text-[var(--link-hover)]">
                Разметка снимков
              </span>
              <span className="mt-1 block text-[15px] text-[var(--muted)]">
                Ответить «птица или нет» по архиву и проверить модель
              </span>
            </span>
            <ChevronRight
              className="size-[18px] shrink-0 text-[var(--muted)]"
              aria-hidden
            />
          </Link>

          {data.days.length > 0 && (
            <div className="mt-8">
              <h3 className="mb-3 text-sm font-semibold text-[var(--muted)]">
                По дням (UTC, отчет Gateway)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[18rem] border-collapse text-left text-[15px] tabular-nums sm:text-base">
                  <thead>
                    <tr>
                      <th className="border-b border-[var(--line)] pb-2 pr-5 text-sm font-semibold text-[var(--muted)]">
                        День
                      </th>
                      <th className="border-b border-[var(--line)] pb-2 pr-5 text-right text-sm font-semibold text-[var(--muted)]">
                        Вызовы
                      </th>
                      <th className="border-b border-[var(--line)] pb-2 text-right text-sm font-semibold text-[var(--muted)]">
                        Расход
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.days.slice(0, 7).map((d) => (
                      <tr key={d.day}>
                        <td className="py-2 pr-5 text-[var(--muted)]">{d.day}</td>
                        <td className="py-2 pr-5 text-right text-[var(--muted)]">
                          {d.requests} выз.
                        </td>
                        <td className="py-2 text-right font-semibold">
                          {usd(d.costUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.errors.length > 0 && (
            <p className="mt-4 text-sm text-[var(--muted)]">
              {data.errors.join(" · ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Остаток кормушки: вписывается вручную (сколько кредитов сейчас на нее
 * выделено), дальше из него вычитается расход модели. Пока не вписан —
 * показываем кредиты всей команды Vercel.
 */
function BudgetTile({
  usage,
  onSaved,
}: {
  usage: BirdAiUsage;
  onSaved: () => void;
}) {
  const { budget } = usage;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  function startEdit() {
    const current = budget?.remainingUsd ?? usage.balanceUsd;
    setDraft(current !== null ? current.toFixed(2) : "");
    setEditing(true);
  }

  async function save(amountUsd: number | null) {
    setSaving(true);
    try {
      const res = await fetch("/api/birdfeeder/budget", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountUsd }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      setEditing(false);
      onSaved();
      toast.success(
        amountUsd === null ? "Остаток сброшен" : "Остаток сохранен",
      );
    } catch (e) {
      toast.error(`Не удалось сохранить: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(draft.replace(",", ".").replace("$", "").trim());
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error("Введите сумму в долларах, например 4 или 3.75");
      return;
    }
    void save(amount);
  }

  if (editing) {
    return (
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <form
          onSubmit={submit}
          className="rounded-lg bg-[var(--surface)] p-3"
        >
          <label
            htmlFor="bird-ai-budget"
            className="block text-sm text-[var(--muted)]"
          >
            Сколько осталось, $
          </label>
          <div className="mt-1.5 flex items-center gap-1.5">
            <Input
              id="bird-ai-budget"
              inputMode="decimal"
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={saving}
              className="min-w-0 tabular-nums"
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={saving}
              className="shrink-0 px-3"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : "Сохранить"}
            </Button>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
              className="link-action text-sm"
            >
              Отмена
            </button>
            {budget && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(null)}
                className="link-action text-sm"
              >
                Показывать кредиты команды
              </button>
            )}
          </div>
        </form>
      </div>
    );
  }

  const hints = [
    budget
      ? `из ${usd(budget.amountUsd)} с ${formatDate(budget.setAt)}`
      : "кредиты команды — впишите свой",
    usage.daysLeft !== null ? `хватит на ~${usage.daysLeft} дн.` : null,
  ].filter(Boolean);

  return (
    <div className="min-w-0">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm leading-snug text-[var(--muted)]">Остаток</span>
        <button
          type="button"
          onClick={startEdit}
          className="link-action text-sm"
          aria-label="Изменить остаток"
        >
          Изменить
        </button>
      </span>
      <span className="mt-1 block break-words text-[30px] font-semibold leading-[1.05] tracking-[-0.025em] tabular-nums">
        {usd(budget?.remainingUsd ?? usage.balanceUsd)}
      </span>
      {hints.map((h) => (
        <span key={h} className="mt-1 block text-[13px] leading-snug text-[var(--muted)]">
          {h}
        </span>
      ))}
    </div>
  );
}

/**
 * Часы работы распознавания птиц: вне окна снимки не забираются с камеры
 * и не уходят в модель. Пресеты по солнцу или фикс. часам, либо свое время.
 */
function BirdAiScheduleSection() {
  const { data, error, mutate } = useSWR(
    "/api/birdfeeder/schedule",
    scheduleFetcher,
    { refreshInterval: 60_000 },
  );

  const [saving, setSaving] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customStart, setCustomStart] = useState("06:00");
  const [customEnd, setCustomEnd] = useState("20:00");

  if (!data && !error) {
    return (
      <div className="mt-8">
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          <span>Загрузка расписания…</span>
        </div>
      </div>
    );
  }

  if (error || !data) return null;

  const currentPresetId = findPreset(data.schedule);
  const isCustomFixed = currentPresetId === null && data.schedule.mode === "fixed";

  async function save(schedule: BirdSchedule | null) {
    setSaving(true);
    try {
      const res = await fetch("/api/birdfeeder/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedule }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      await mutate(body, false);
      setCustomOpen(false);
      toast.success(
        schedule === null
          ? "Расписание сброшено к настройкам по умолчанию"
          : "Часы работы сохранены",
      );
    } catch (e) {
      toast.error(`Не удалось сохранить: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseSchedule({
      mode: "fixed",
      start: customStart,
      end: customEnd,
    });
    if (!parsed) {
      toast.error(
        "Укажите разное корректное время начала и конца, например 07:00 и 20:00",
      );
      return;
    }
    void save(parsed);
  }

  function startCustomEdit() {
    if (data?.schedule.mode === "fixed") {
      setCustomStart(data.schedule.start);
      setCustomEnd(data.schedule.end);
    }
    setCustomOpen(true);
  }

  const chipBase =
    "inline-flex min-h-11 items-center text-[15px] disabled:cursor-not-allowed disabled:opacity-50";
  const chipActive = "font-bold text-[var(--fg)] no-underline";
  const chipIdle =
    "text-[var(--link)] underline decoration-[color-mix(in_srgb,currentColor_32%,transparent)] underline-offset-[0.25em] hover:text-[var(--link-hover)]";

  return (
    <div className="mt-8">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="text-base font-semibold">Часы работы</h3>
        {data.awakeNow ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ok)]">
            <span aria-hidden className="size-2 rounded-full bg-[var(--ok)]" />
            Сейчас активно
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--muted)]">
            <span aria-hidden className="size-2 rounded-full bg-[var(--faint)]" />
            Вне окна
          </span>
        )}
      </div>

      <p className="mb-2 text-[15px] text-[var(--muted)]">
        {data.today.start && data.today.end ? (
          <>
            Сегодня:{" "}
            <strong className="font-semibold text-[var(--fg)]">
              {data.today.start}–{data.today.end}
            </strong>
            {" · "}
            {data.location.city}
          </>
        ) : (
          <strong className="font-semibold text-[var(--fg)]">Круглосуточно</strong>
        )}
      </p>

      <div className="flex flex-wrap gap-x-[18px] gap-y-0">
        {SCHEDULE_PRESETS.map((p) => {
          const isActive = currentPresetId === p.id && !customOpen;
          return (
            <button
              key={p.id}
              type="button"
              className={cn(chipBase, isActive ? chipActive : chipIdle)}
              aria-pressed={isActive}
              disabled={saving}
              onClick={() => {
                setCustomOpen(false);
                void save(p.schedule);
              }}
            >
              {p.title}
            </button>
          );
        })}
        <button
          type="button"
          className={cn(
            chipBase,
            isCustomFixed || customOpen ? chipActive : chipIdle,
          )}
          aria-pressed={isCustomFixed || customOpen}
          disabled={saving}
          onClick={startCustomEdit}
        >
          {isCustomFixed && !customOpen && data.schedule.mode === "fixed"
            ? `Свое: ${data.schedule.start}–${data.schedule.end}`
            : "Свое время"}
        </button>
      </div>

      {customOpen && (
        <form
          onSubmit={handleCustomSubmit}
          className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-[var(--surface)] p-3 text-sm"
        >
          <label className="flex items-center gap-2 text-[var(--muted)]">
            С
            <Input
              type="time"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              disabled={saving}
              className="w-28 tabular-nums"
              required
            />
          </label>
          <label className="flex items-center gap-2 text-[var(--muted)]">
            до
            <Input
              type="time"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              disabled={saving}
              className="w-28 tabular-nums"
              required
            />
          </label>
          <Button type="submit" variant="outline" size="sm" disabled={saving}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : "Сохранить"}
          </Button>
          <button
            type="button"
            className="link-action text-sm"
            disabled={saving}
            onClick={() => setCustomOpen(false)}
          >
            Отмена
          </button>
        </form>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-[var(--muted)]">
        <span>
          Рассвет {data.today.sun.dawn}, восход {data.today.sun.sunrise}, закат{" "}
          {data.today.sun.sunset}, сумерки {data.today.sun.dusk}
        </span>
        {data.stored && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void save(null)}
            className="link-action text-sm"
          >
            По умолчанию
          </button>
        )}
      </div>
    </div>
  );
}
