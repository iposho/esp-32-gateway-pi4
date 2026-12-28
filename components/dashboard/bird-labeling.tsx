"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Metric } from "@/components/ui/metric";
import type { LabelFilter, LabelItem, LabelsResponse } from "@/app/api/birdfeeder/labels/route";
import type { BirdAiUsage } from "@/lib/bird-ai-usage";
import { REGION_SPECIES } from "@/lib/bird-species";
import { cn } from "@/lib/utils";

/*
 * Разметка снимков из архива для проверки модели: человек отвечает «птица / нет»
 * и вид, /api/birdfeeder/eval сравнивает с этим ответы модели. Цель — 30–50
 * размеченных снимков, в первую очередь спорных и ошибочных.
 */

const FILTERS: Array<{ value: LabelFilter; label: string; hint: string }> = [
  { value: "unlabeled", label: "Не размечены", hint: "все снимки без вашего ответа" },
  { value: "uncertain", label: "Спорные", hint: "модель уверена в птице на 30–70%" },
  { value: "model-bird", label: "Модель: птица", hint: "ищите ложные «да»: ветки, тени, руки" },
  { value: "model-nobird", label: "Модель: нет", hint: "ищите пропущенных птиц" },
  { value: "labeled", label: "Размечены", hint: "проверить и поправить свои ответы" },
];

/** Сколько размеченных снимков нужно, чтобы цифры eval что-то значили */
const LABEL_GOAL = 40;
/** Вид неясен — птица есть, но какая, не видно */
const SPECIES_UNKNOWN = "";
const SPECIES_OTHER = "__other";

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error((body as { error?: string } | null)?.error ?? `HTTP ${res.status}`);
  return body as T;
}

function percent(v: number | null | undefined): string {
  return v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function photoUrl(id: number): string {
  return `/api/birdfeeder/photo?detection=${id}`;
}

const chipBase =
  "inline-flex min-h-11 items-center text-[15px] disabled:cursor-not-allowed disabled:opacity-50";
const chipActive = "font-bold text-[var(--fg)] no-underline";
const chipIdle =
  "text-[var(--link)] underline decoration-[color-mix(in_srgb,currentColor_32%,transparent)] underline-offset-[0.25em] hover:text-[var(--link-hover)]";

export function BirdLabeling() {
  const [filter, setFilter] = useState<LabelFilter>("unlabeled");

  const { data, error, isLoading, size, setSize, mutate } = useSWRInfinite<LabelsResponse>(
    (index, prev) => {
      if (prev && prev.nextBefore === null) return null;
      const params = new URLSearchParams({ filter });
      if (index > 0 && prev?.nextBefore) params.set("before", String(prev.nextBefore));
      return `/api/birdfeeder/labels?${params}`;
    },
    (url: string) => json<LabelsResponse>(url),
    { revalidateFirstPage: false },
  );

  const items = data?.flatMap((p) => p.items) ?? [];
  const counts = data?.[data.length - 1]?.counts ?? data?.[0]?.counts;
  const hasMore = data ? data[data.length - 1]?.nextBefore !== null : false;
  const loadingMore = size > 0 && data !== undefined && typeof data[size - 1] === "undefined";

  /** Записать ответ и сразу показать его в карточке, не перезагружая ленту */
  async function saveLabel(item: LabelItem, labelBird: boolean | null, speciesLatin: string | null) {
    const patch = (labelBirdValue: boolean | null, latin: string | null) =>
      mutate(
        (pages) =>
          pages?.map((p) => ({
            ...p,
            items: p.items.map((i) =>
              i.id === item.id ? { ...i, labelBird: labelBirdValue, labelSpeciesLatin: latin } : i,
            ),
          })),
        { revalidate: false },
      );
    const prev = { labelBird: item.labelBird, latin: item.labelSpeciesLatin };
    void patch(labelBird, labelBird ? speciesLatin : null);
    try {
      const res = await json<{ labelSpeciesLatin: string | null }>("/api/birdfeeder/labels", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, labelBird, speciesLatin }),
      });
      void patch(labelBird, res.labelSpeciesLatin);
    } catch (e) {
      void patch(prev.labelBird, prev.latin);
      toast.error(`Не сохранилось: ${(e as Error).message}`);
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto w-full max-w-[1160px] px-5 pb-12 pt-2 sm:px-12 sm:pt-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 text-[15px]"
          >
            <ArrowLeft className="size-[15px]" aria-hidden />
            Устройства
          </Link>
          <button
            type="button"
            className="link-action text-[15px]"
            onClick={() => void mutate()}
            aria-label="Обновить"
          >
            <RefreshCw
              className={cn("mr-1 size-3.5", isLoading && "animate-spin")}
              aria-hidden
            />
            Обновить
          </button>
        </div>

        <div className="mt-1">
          <p className="text-sm text-[var(--muted)]">Кормушка</p>
          <h1 className="mt-2 text-[31px] font-bold leading-[1.08] tracking-[-0.028em] sm:text-[44px] sm:leading-[1.06]">
            Разметка снимков
          </h1>
          <p className="mt-3.5 max-w-[68ch] text-base leading-[1.42] sm:text-[18px] sm:leading-[1.38]">
            Отметьте, есть ли на снимке птица и какая. По этим ответам проверка модели считает,
            как часто она ошибается, и помогает выбрать порог уверенности. Важнее всего спорные
            снимки и ошибки модели, а не очевидные.
          </p>
        </div>

        {counts && (
          <div className="mt-8 grid grid-cols-2 gap-x-7 gap-y-5 sm:grid-cols-4">
            <Metric size="lg" label="В архиве" value={String(counts.archived)} />
            <Metric
              size="lg"
              label="Размечено"
              value={String(counts.labeled)}
              note={
                counts.labeled >= LABEL_GOAL
                  ? "достаточно для проверки"
                  : `для проверки нужно ~${LABEL_GOAL}`
              }
            />
            <Metric size="lg" label="С птицей" value={String(counts.labeledBird)} />
            <Metric size="lg" label="Без птицы" value={String(counts.labeledNoBird)} />
          </div>
        )}

        <EvalPanel labeled={counts?.labeled ?? 0} />

        <div className="mb-7 mt-8 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-base">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={cn(chipBase, filter === f.value ? chipActive : chipIdle)}
            >
              {f.label}
            </button>
          ))}
          <span className="text-sm text-[var(--muted)]">
            {FILTERS.find((f) => f.value === filter)?.hint}
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-7 rounded-lg bg-[var(--surface)] px-4 py-3 text-base text-[var(--err)]"
          >
            Не удалось загрузить снимки: {(error as Error).message}
          </div>
        )}
        {isLoading && (
          <Loader2 className="size-5 animate-spin text-[var(--muted)]" aria-hidden />
        )}
        {!isLoading && !error && items.length === 0 && (
          <p className="text-base text-[var(--muted)]">
            Здесь пусто. Архив пополняется снимками, которые уходят в модель днем.
          </p>
        )}

        <div className="grid grid-cols-1 gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <LabelCard key={item.id} item={item} onLabel={saveLabel} />
          ))}
        </div>

        {hasMore && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              className="link-action text-base"
              onClick={() => void setSize(size + 1)}
              disabled={loadingMore}
            >
              {loadingMore && <Loader2 className="mr-1 size-3.5 animate-spin" aria-hidden />}
              Показать еще
            </button>
          </div>
        )}
      </main>
    </DashboardShell>
  );
}

function ModelAnswer({ item }: { item: LabelItem }) {
  if (item.error) {
    return <span className="text-[var(--err)]">Ошибка модели</span>;
  }
  if (item.isBird === null) return <span className="text-[var(--muted)]">Модель не ответила</span>;
  const sure = item.birdConfidence === null ? "" : ` · ${percent(item.birdConfidence)}`;
  if (!item.isBird) {
    return (
      <span>
        Модель: нет птицы{sure}
        {item.species && (
          <span className="text-[var(--muted)]"> (думала: {item.species})</span>
        )}
      </span>
    );
  }
  return (
    <span>
      Модель: птица{item.count > 1 ? ` ×${item.count}` : ""}
      {sure}
      {item.species && (
        <>
          {" · "}
          <span className="text-[var(--fg)]">{item.species}</span>
          {item.confidence ? ` ${percent(item.confidence)}` : ""}
        </>
      )}
    </span>
  );
}

function LabelCard({
  item,
  onLabel,
}: {
  item: LabelItem;
  onLabel: (item: LabelItem, labelBird: boolean | null, speciesLatin: string | null) => Promise<void>;
}) {
  const [other, setOther] = useState(false);
  const [otherLatin, setOtherLatin] = useState("");
  const knownLatin = REGION_SPECIES.some((s) => s.latin === item.labelSpeciesLatin);
  const selectValue =
    item.labelSpeciesLatin === null
      ? SPECIES_UNKNOWN
      : knownLatin
        ? item.labelSpeciesLatin
        : SPECIES_OTHER;

  /** «Птица»: сразу подставляем вид, который назвала модель, — чаще всего он верен */
  function markBird() {
    const guess = item.latin && REGION_SPECIES.some((s) => s.latin === item.latin) ? item.latin : null;
    void onLabel(item, true, item.labelBird === true ? item.labelSpeciesLatin : guess);
  }

  const agrees = item.labelBird !== null && item.isBird !== null && item.labelBird === item.isBird;
  const disagrees = item.labelBird !== null && item.isBird !== null && item.labelBird !== item.isBird;

  return (
    <article className="flex min-w-0 flex-col gap-2.5">
      <a
        href={photoUrl(item.id)}
        target="_blank"
        rel="noreferrer"
        className="block overflow-hidden rounded-[10px] bg-[var(--surface)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- JPEG из архива, оптимизатор не нужен */}
        <img
          src={photoUrl(item.id)}
          alt={`Снимок ${item.id}`}
          loading="lazy"
          className="aspect-[4/3] w-full object-cover"
        />
      </a>

      <div className="flex items-baseline justify-between gap-3 text-sm text-[var(--muted)]">
        <span>{formatDate(item.shotAt)}</span>
        <span className="truncate font-mono text-[13px]">
          #{item.id} · {item.promptVersion ?? "до v3"}
        </span>
      </div>

      <p className="text-[15px] leading-snug">
        <ModelAnswer item={item} />
      </p>
      {agrees && (
        <p className="text-sm font-semibold text-[var(--ok)]">Совпадает с моделью</p>
      )}
      {disagrees && (
        <p className="text-sm font-semibold text-[var(--warn)]">Модель ошиблась</p>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          size="sm"
          variant={item.labelBird === true ? "default" : "outline"}
          className="min-w-[110px] flex-1 text-[15px]"
          onClick={markBird}
        >
          Птица
        </Button>
        <Button
          size="sm"
          variant={item.labelBird === false ? "default" : "outline"}
          className="min-w-[110px] flex-1 text-[15px]"
          onClick={() => void onLabel(item, false, null)}
        >
          Нет птицы
        </Button>
        {item.labelBird !== null && (
          <button
            type="button"
            className="link-action text-sm"
            onClick={() => void onLabel(item, null, null)}
          >
            Снять
          </button>
        )}
      </div>

      {item.labelBird === true && (
        <div className="flex flex-col gap-2">
          <Select
            value={other ? SPECIES_OTHER : selectValue}
            onChange={(e) => {
              const v = e.target.value;
              if (v === SPECIES_OTHER) {
                setOther(true);
                return;
              }
              setOther(false);
              void onLabel(item, true, v === SPECIES_UNKNOWN ? null : v);
            }}
            aria-label="Вид птицы"
            className="text-[15px]"
          >
            <option value={SPECIES_UNKNOWN}>Вид неясен</option>
            {REGION_SPECIES.map((s) => (
              <option key={s.latin} value={s.latin}>
                {s.ru} ({s.latin})
              </option>
            ))}
            <option value={SPECIES_OTHER}>
              {selectValue === SPECIES_OTHER ? `Другой: ${item.labelSpeciesLatin}` : "Другой…"}
            </option>
          </Select>
          {other && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!otherLatin.trim()) return;
                setOther(false);
                void onLabel(item, true, otherLatin.trim());
              }}
            >
              <Input
                autoFocus
                value={otherLatin}
                onChange={(e) => setOtherLatin(e.target.value)}
                placeholder="Латинское название, напр. Upupa epops"
                className="text-sm"
              />
              <Button variant="outline" size="sm" type="submit" className="shrink-0">
                Сохранить
              </Button>
            </form>
          )}
        </div>
      )}
    </article>
  );
}

type EvalMetrics = {
  n: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number | null;
  recall: number | null;
  speciesAccuracy: number | null;
};

type EvalResponse = {
  model: string;
  reference: boolean;
  minBirdConfidence: number;
  current: EvalMetrics & {
    byThreshold: Array<EvalMetrics & { threshold: number }>;
    errors: number;
    costUsd: number;
    avgCostUsd: number | null;
    avgMs: number | null;
  };
  stored: Record<string, EvalMetrics>;
  results: Array<{ id: number; label: boolean; bird?: boolean; birdConfidence?: number | null; error?: string }>;
};

/** Ответ GET/POST /api/birdfeeder/eval: идущий прогон и последний результат */
type EvalState = {
  run: { startedAt: string; done: number; total: number; model: string } | null;
  last: { finishedAt: string; report: EvalResponse } | null;
  error: string | null;
};

const EVAL_LIMITS = [20, 50];
/** Как часто спрашивать сервер, пока прогон идет */
const EVAL_POLL_MS = 2_000;

/**
 * Прогон /api/birdfeeder/eval: платный, поэтому только по кнопке и с подтверждением цены.
 * Идет на сервере в фоне (долгий запрос рвет прокси): страница опрашивает состояние,
 * показывает прогресс и последний результат — он переживает перезагрузку страницы.
 * Показывает точность и полноту по порогам и снимки, где модель ошиблась.
 */
function EvalPanel({ labeled }: { labeled: number }) {
  const [limit, setLimit] = useState(20);
  const [starting, setStarting] = useState(false);
  const { data: evalState, mutate: mutateEval } = useSWR<EvalState>(
    "/api/birdfeeder/eval",
    (url: string) => json<EvalState>(url),
    { refreshInterval: (latest) => (latest?.run ? EVAL_POLL_MS : 0) },
  );
  const run = evalState?.run ?? null;
  const running = starting || run !== null;
  const result = evalState?.last?.report ?? null;
  const { data: usage } = useSWR("/api/birdfeeder/usage", (url: string) => json<BirdAiUsage>(url));

  const calls = Math.min(limit, labeled);
  const estimate =
    usage?.avgPhotoUsd !== null && usage?.avgPhotoUsd !== undefined
      ? `≈ $${(usage.avgPhotoUsd * calls).toFixed(4)}`
      : "цена неизвестна";

  async function start() {
    const ok = window.confirm(
      `Прогнать ${calls} размеченных снимков через модель?\n` +
        `Это ${calls} платных вызовов (${estimate}), они входят в дневной лимит.`,
    );
    if (!ok) return;
    setStarting(true);
    try {
      await mutateEval(json<EvalState>(`/api/birdfeeder/eval?limit=${limit}`, { method: "POST" }), {
        revalidate: false,
      });
    } catch (e) {
      toast.error(`Проверка не запустилась: ${(e as Error).message}`);
      void mutateEval();
    } finally {
      setStarting(false);
    }
  }

  const threshold = result?.minBirdConfidence ?? 0;
  const mistakes =
    result?.results.filter(
      (r) =>
        !r.error &&
        r.bird !== undefined &&
        (r.bird && (r.birdConfidence ?? 1) >= threshold) !== r.label,
    ) ?? [];

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[21px] font-bold leading-[1.2] tracking-[-0.012em]">
            Проверка модели
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Последние размеченные снимки через текущий промпт и модель: {calls} вызовов, {estimate}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            aria-label="Сколько снимков"
            className="w-auto"
          >
            {EVAL_LIMITS.map((n) => (
              <option key={n} value={n}>
                {n} снимков
              </option>
            ))}
          </Select>
          <Button variant="outline" onClick={() => void start()} disabled={running || labeled === 0}>
            {running && <Loader2 className="size-4 animate-spin" />}
            Проверить
          </Button>
        </div>
      </div>

      {run && (
        <p className="mt-4 text-base text-[var(--muted)]" aria-live="polite">
          Идет проверка: {run.done} из {run.total} снимков. Страницу можно закрыть — результат
          останется здесь.
        </p>
      )}
      {!run && evalState?.error && (
        <p className="mt-4 text-base text-[var(--err)]">
          Последняя проверка не завершилась: {evalState.error}
        </p>
      )}

      {result && (
        <div className="mt-6 flex flex-col gap-5">
          <div className="grid grid-cols-3 gap-x-7 gap-y-4">
            <Metric size="sm" label="Точность" value={percent(result.current.precision)} />
            <Metric size="sm" label="Полнота" value={percent(result.current.recall)} />
            <Metric size="sm" label="Вид" value={percent(result.current.speciesAccuracy)} />
          </div>

          <p className="text-sm text-[var(--muted)]">
            {evalState?.last ? `${formatDate(evalState.last.finishedAt)} · ` : ""}
            {result.model}
            {result.reference ? " · с кадром для сравнения, где он был" : ""} · {result.current.n} снимков ·
            ${result.current.costUsd.toFixed(4)}
            {result.current.avgMs !== null ? ` · ${result.current.avgMs} мс на снимок` : ""}
            {result.current.errors > 0 ? ` · ошибок: ${result.current.errors}` : ""}
          </p>

          <p className="text-sm text-[var(--muted)]">
            В наборе: с птицей — {result.current.tp + result.current.fn}, без птицы —{" "}
            {result.current.fp + result.current.tn}. Верных «нет» — {result.current.tn}.
          </p>

          {result.current.tp + result.current.fn === 0 && (
            <p className="rounded-lg bg-[var(--surface)] px-4 py-3 text-sm text-[var(--warn)]">
              В наборе нет снимков с птицей, поэтому точность и полноту не посчитать и порог
              не выбрать. Разметьте хотя бы 10–15 снимков с птицами (фильтр «Модель: птица»)
              и запустите проверку еще раз.
            </p>
          )}
          {result.current.fp + result.current.tn === 0 && (
            <p className="rounded-lg bg-[var(--surface)] px-4 py-3 text-sm text-[var(--warn)]">
              В наборе нет снимков без птицы: ложные «да» не проверить. Разметьте 10–15 таких
              снимков (фильтр «Модель: нет» или «Спорные»).
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-left text-[15px] tabular-nums">
              <thead>
                <tr>
                  <th className="border-b border-[var(--line)] pb-2 pr-4 text-sm font-semibold text-[var(--muted)]">
                    Порог уверенности
                  </th>
                  <th
                    className="border-b border-[var(--line)] pb-2 pl-4 text-right text-sm font-semibold text-[var(--muted)]"
                    title="Доля настоящих птиц среди ответов «птица»"
                  >
                    Точность
                  </th>
                  <th
                    className="border-b border-[var(--line)] pb-2 pl-4 text-right text-sm font-semibold text-[var(--muted)]"
                    title="Доля найденных птиц"
                  >
                    Полнота
                  </th>
                  <th className="border-b border-[var(--line)] pb-2 pl-4 text-right text-sm font-semibold text-[var(--muted)]">
                    Ложные «да»
                  </th>
                  <th className="border-b border-[var(--line)] pb-2 pl-4 text-right text-sm font-semibold text-[var(--muted)]">
                    Пропуски
                  </th>
                </tr>
              </thead>
              <tbody>
                <MetricsRow label="без порога" m={result.current} />
                {result.current.byThreshold.filter((t) => t.threshold > 0).map((t) => (
                  <MetricsRow
                    key={t.threshold}
                    label={`≥ ${t.threshold}${t.threshold === threshold && threshold > 0 ? " (сейчас)" : ""}`}
                    m={t}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {result.current.speciesAccuracy !== null && (
            <p className="text-sm text-[var(--muted)]">
              Вид угадан в {percent(result.current.speciesAccuracy)} найденных птиц с размеченным видом.
            </p>
          )}

          {Object.keys(result.stored).length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--muted)]">
                Сохраненные ответы на тех же снимках, по версиям промпта
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[24rem] border-collapse text-left text-[15px] tabular-nums">
                  <tbody>
                    {Object.entries(result.stored).map(([version, m]) => (
                      <MetricsRow key={version} label={`${version} (${m.n})`} m={m} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {mistakes.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[var(--muted)]">
                Ошибки модели при текущем пороге ({mistakes.length})
              </h3>
              <div className="flex flex-wrap gap-4">
                {mistakes.map((r) => (
                  <a
                    key={r.id}
                    href={photoUrl(r.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="w-28 text-sm text-[var(--muted)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- JPEG из архива */}
                    <img
                      src={photoUrl(r.id)}
                      alt={`Снимок ${r.id}`}
                      loading="lazy"
                      className="aspect-[4/3] w-full rounded-[10px] object-cover"
                    />
                    <span className="mt-1 block">
                      {r.label ? "пропустила птицу" : "лишняя птица"} {percent(r.birdConfidence)}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function MetricsRow({ label, m }: { label: string; m: EvalMetrics }) {
  return (
    <tr>
      <td className="py-2 pr-4 text-[var(--muted)]">{label}</td>
      <td className="py-2 pl-4 text-right font-semibold">{percent(m.precision)}</td>
      <td className="py-2 pl-4 text-right font-semibold">{percent(m.recall)}</td>
      <td className="py-2 pl-4 text-right">{m.fp}</td>
      <td className="py-2 pl-4 text-right">{m.fn}</td>
    </tr>
  );
}
