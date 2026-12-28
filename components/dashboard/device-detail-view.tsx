"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CameraOff,
  ChevronDown,
  Loader2,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Metric } from "@/components/ui/metric";
import { DeviceStatusBar } from "./device-status-bar";
import {
  DeviceControls,
  getUserCommands,
  type SendCommand,
} from "./device-controls";
import { CommandsReference } from "./commands-reference";
import { PinManagerModal } from "./pin-manager-modal";
import { FileManagerModal } from "./file-manager-modal";
import { BirdAiUsageSection } from "./bird-ai-usage";
import {
  getDetailMetricGroups,
  getDeviceIp,
  getFirmwareInfo,
  hasCameraMetrics,
} from "@/lib/metrics";
import { isDangerousCommand } from "@/lib/commands";
import { getOtaStatus, uploadDeviceFirmware } from "@/lib/ota";
import type { CommandDef, Device, Telemetry } from "@/lib/types";
import { cn } from "@/lib/utils";

type DeviceWithLatest = Device & { latest: Telemetry | null };

/** Эти показания уже видны в «Обслуживании» — в основном списке не дублируем */
const SERVICE_INFO_KEYS = new Set([
  "ip",
  "fw_version",
  "fw_date",
  "firmware_version",
  "firmware_date",
]);

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mt-12 sm:mt-14", className)}>
      <h2 className="mb-4 text-2xl font-bold leading-[1.12] tracking-[-0.02em] sm:text-[30px]">
        {title}
      </h2>
      {children}
    </section>
  );
}

function formatShotTime(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (sameDay) return `сегодня в ${time}`;
  return date.toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DeviceDetailView({
  device,
  onCommand,
  onDelete,
  onRename,
}: {
  device: DeviceWithLatest;
  onCommand: SendCommand;
  onDelete?: (deviceId: string) => Promise<void>;
  onRename?: (deviceId: string, name: string) => Promise<void>;
}) {
  const online = device.is_online;
  const payload = device.latest?.payload ?? {};
  const userCommands = getUserCommands(device);
  const controlledKeys = new Set(
    userCommands
      .filter((c) => c.type === "toggle" || c.type === "range")
      .map((c) => c.action),
  );
  const metricGroups = getDetailMetricGroups(device.metadata, payload)
    .map(({ group, metrics }) => ({
      group,
      metrics: metrics.filter(
        (m) =>
          !controlledKeys.has(m.def.key) && !SERVICE_INFO_KEYS.has(m.def.key),
      ),
    }))
    .filter((g) => g.metrics.length > 0);

  return (
    <>
      <Link
        href="/dashboard"
        className="mb-5 inline-flex min-h-11 items-center gap-1.5 text-[15px]"
      >
        <ArrowLeft className="size-[15px]" aria-hidden />
        Все устройства
      </Link>

      <DeviceHeader device={device} onRename={onRename} />

      {!online && (
        <div className="mt-7 flex items-start gap-2.5 rounded-lg bg-[var(--surface)] px-4 py-3.5 text-base text-[var(--muted)]">
          <WifiOff
            className="mt-0.5 size-[18px] shrink-0 text-[var(--muted)]"
            aria-hidden
          />
          <p>
            Устройство сейчас не на связи, поэтому управление недоступно.
            Проверьте питание и Wi-Fi — как только оно подключится, все
            заработает автоматически.
          </p>
        </div>
      )}

      {userCommands.length > 0 && (
        <Section title="Управление">
          <DeviceControls device={device} onCommand={onCommand} />
        </Section>
      )}

      {hasCameraMetrics(payload) && (
        <Section title="Камера">
          <CameraSection
            device={device}
            online={online}
            payload={payload}
            onCommand={onCommand}
          />
        </Section>
      )}

      {/* Камера кормушки: ее телеметрия несет счетчик визитов */}
      {"bird_visits_today" in payload && (
        <Section title="Распознавание птиц">
          <BirdAiUsageSection />
        </Section>
      )}

      {metricGroups.length > 0 && (
        <Section title="Показания">
          <div className="flex flex-col gap-6">
            {metricGroups.map(({ group, metrics }) => (
              <div key={group}>
                {metricGroups.length > 1 && (
                  <h3 className="mb-3 text-sm font-semibold text-[var(--muted)]">
                    {group}
                  </h3>
                )}
                <div className="grid grid-cols-2 gap-x-7 gap-y-5 sm:grid-cols-3">
                  {metrics.map((metric) => (
                    <Metric
                      key={metric.def.key}
                      label={metric.label}
                      value={metric.formatted}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <MaintenanceSection
        device={device}
        online={online}
        payload={payload}
        onCommand={onCommand}
        onDelete={onDelete}
      />
    </>
  );
}

/* ── Заголовок: название (с переименованием) и статус ── */

function DeviceHeader({
  device,
  onRename,
}: {
  device: DeviceWithLatest;
  onRename?: (deviceId: string, name: string) => Promise<void>;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(device.name);
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) setDraft(device.name);
  }, [device.name, isEditing]);

  useEffect(() => {
    if (isEditing) inputRef.current?.select();
  }, [isEditing]);

  async function save() {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === device.name || !onRename) {
      if (!trimmed) toast.error("Название не может быть пустым");
      setDraft(device.name);
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    try {
      await onRename(device.device_id, trimmed);
      toast.success("Название сохранено");
      setIsEditing(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ошибка переименования");
      setDraft(device.name);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div>
      {isEditing ? (
        <Input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void save();
            if (e.key === "Escape") {
              setDraft(device.name);
              setIsEditing(false);
            }
          }}
          onBlur={() => void save()}
          disabled={isSaving}
          className="h-11 max-w-md px-3 text-2xl font-bold tracking-[-0.02em]"
          maxLength={100}
          aria-label="Название устройства"
        />
      ) : (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 break-words text-[31px] font-bold leading-[1.08] tracking-[-0.028em] sm:text-[44px] sm:leading-[1.06]">
            {device.name}
          </h1>
          {onRename && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="text-[15px]"
              onClick={() => setIsEditing(true)}
            >
              Переименовать
            </Button>
          )}
        </div>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <DeviceStatusBar
          showSeparator
          online={device.is_online}
          lastSeen={device.last_seen}
          payload={device.latest?.payload ?? {}}
        />
        <span aria-hidden className="text-[var(--faint)]">·</span>
        <span className="font-mono text-sm text-[var(--muted)]">{device.device_id}</span>
      </div>
    </div>
  );
}

/* ── Камера ── */

function CameraSection({
  device,
  online,
  payload,
  onCommand,
}: {
  device: DeviceWithLatest;
  online: boolean;
  payload: Record<string, unknown>;
  onCommand: SendCommand;
}) {
  const [imgTimestamp, setImgTimestamp] = useState(Date.now());
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  /** Скачанный кадр: показываем его же, чтобы файл совпадал с картинкой */
  const [downloadedUrl, setDownloadedUrl] = useState<string | null>(null);
  const retryRef = useRef(0);
  const hasPhoto = Boolean(payload.last_photo_url);
  const photoUrl = `/api/devices/${encodeURIComponent(device.device_id)}/camera`;
  const shotTime = formatShotTime(device.latest?.created_at);

  useEffect(() => {
    return () => {
      if (downloadedUrl) URL.revokeObjectURL(downloadedUrl);
    };
  }, [downloadedUrl]);

  useEffect(() => {
    if (payload.capture_count) {
      // Новый снимок по команде: показываем его, а не ранее скачанный кадр
      setDownloadedUrl(null);
      setImgTimestamp(Date.now());
      setImgError(false);
      retryRef.current = 0;
    }
  }, [payload.capture_count]);

  function refreshPhoto() {
    setDownloadedUrl(null);
    setImgLoading(true);
    setImgError(false);
    retryRef.current = 0;
    setImgTimestamp(Date.now());
  }

  // Кадр с камеры каждый раз новый (no-store): берем свежий, сохраняем файлом
  // и его же показываем
  async function download() {
    setIsDownloading(true);
    try {
      const res = await fetch(`${photoUrl}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      const stamp = new Date()
        .toLocaleString("sv-SE")
        .replace(" ", "_")
        .replaceAll(":", "-");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${device.device_id}_${stamp}.jpg`;
      a.click();
      setDownloadedUrl(url);
      setImgError(false);
    } catch (e) {
      toast.error(
        `Не удалось скачать снимок: ${e instanceof Error ? e.message : e}`,
      );
    } finally {
      setIsDownloading(false);
    }
  }

  async function capture() {
    setIsCapturing(true);
    try {
      await onCommand(device.device_id, { action: "capture" });
      toast.success("Снимок запрошен — он появится через пару секунд");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось сделать снимок");
    } finally {
      setIsCapturing(false);
    }
  }

  return (
    <>
      <div className="overflow-hidden rounded-[10px] bg-[var(--surface)]">
        {hasPhoto && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={downloadedUrl ?? `${photoUrl}?t=${imgTimestamp}`}
            alt={`Снимок камеры «${device.name}»`}
            className={cn(
              "aspect-video w-full object-contain",
              imgLoading ? "opacity-50" : "opacity-100",
            )}
            onLoad={() => {
              setImgLoading(false);
              setImgError(false);
              retryRef.current = 0;
            }}
            onError={() => {
              setImgLoading(false);
              setImgError(true);
              // Повторяем до 2 раз с растущей паузой
              if (retryRef.current < 2) {
                retryRef.current++;
                setTimeout(refreshPhoto, 2000 * 2 ** (retryRef.current - 1));
              }
            }}
          />
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center gap-2 text-base text-[var(--muted)]">
            <CameraOff className="size-8 text-[var(--faint)]" aria-hidden />
            {online ? "Снимка пока нет" : "Камера не на связи"}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[15px] text-[var(--muted)]">
        <span>
          {hasPhoto ? "Последний снимок" : "Снимок камеры"}
          {hasPhoto && shotTime ? ` · ${shotTime}` : ""}
        </span>
        <span className="flex flex-wrap items-center gap-x-[22px] gap-y-1">
          <Button
            className="min-h-11 px-4 text-[15px]"
            disabled={!online || isCapturing}
            onClick={() => void capture()}
          >
            {isCapturing && <Loader2 className="size-4 animate-spin" />}
            Сделать снимок
          </Button>
          <button
            type="button"
            className="link-action"
            onClick={() => void download()}
            disabled={!hasPhoto || !online || isDownloading}
          >
            {isDownloading ? "Скачиваем…" : "Скачать"}
          </button>
          <button
            type="button"
            className="link-action"
            onClick={refreshPhoto}
            disabled={!hasPhoto}
          >
            <RefreshCw
              className={cn("mr-1 size-3.5", imgLoading && "animate-spin")}
              aria-hidden
            />
            Обновить
          </button>
        </span>
      </div>
    </>
  );
}

/* ── Обслуживание: все техническое ── */

function MaintenanceSection({
  device,
  online,
  payload,
  onCommand,
  onDelete,
}: {
  device: DeviceWithLatest;
  online: boolean;
  payload: Record<string, unknown>;
  onCommand: SendCommand;
  onDelete?: (deviceId: string) => Promise<void>;
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isFileModalOpen, setIsFileModalOpen] = useState(false);
  const [custom, setCustom] = useState('{ "action": "led", "value": true }');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ip = getDeviceIp(payload);
  const firmware = getFirmwareInfo(payload);
  const { otaStatus, isOtaActive } = getOtaStatus(payload);
  const otaLabel =
    otaStatus === "failed"
      ? "Обновление не удалось"
      : otaStatus === "success"
        ? "Прошивка обновлена"
        : isOtaActive
          ? "Идет обновление"
          : "Нет активных обновлений";
  const dangerousCommands = (device.metadata?.commands ?? []).filter(
    isDangerousCommand,
  );

  async function run(key: string, body: Record<string, unknown>, done: string) {
    setBusyAction(key);
    try {
      await onCommand(device.device_id, body);
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось отправить команду");
    } finally {
      setBusyAction(null);
    }
  }

  function runDangerous(cmd: CommandDef) {
    if (!window.confirm(`${cmd.title}: «${device.name}»?`)) return;
    void run(cmd.action, { action: cmd.action }, `${cmd.title}: команда отправлена`);
  }

  function sendCustom() {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(custom);
    } catch {
      toast.error("Это не похоже на JSON — проверьте кавычки и скобки");
      return;
    }
    void run("custom", parsed, "Команда отправлена");
  }

  async function handleFirmware(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (
      !window.confirm(
        `Установить прошивку «${file.name}» на «${device.name}»? Устройство перезагрузится.`,
      )
    )
      return;

    setIsUploading(true);
    try {
      await uploadDeviceFirmware(device.device_id, file);
      toast.success("Прошивка отправлена — прогресс виден под названием устройства");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ошибка обновления прошивки");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDelete() {
    if (!onDelete) return;
    if (
      !window.confirm(
        `Удалить «${device.name}» из списка вместе с историей показаний?\n\nЕсли устройство снова подключится к сети, оно появится заново.`,
      )
    )
      return;
    setIsDeleting(true);
    try {
      await onDelete(device.device_id);
      toast.success("Устройство удалено");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ошибка удаления");
      setIsDeleting(false);
    }
  }

  return (
    <>
      <Section title="Обслуживание">
        <dl className="grid grid-cols-[120px_1fr] gap-x-3.5 gap-y-2.5 text-[15px] sm:grid-cols-[180px_1fr] sm:gap-x-6 sm:gap-y-3 sm:text-[17px]">
          <dt className="text-[var(--muted)]">ID устройства</dt>
          <dd className="break-all font-mono text-sm sm:text-base">
            {device.device_id}
          </dd>
          <dt className="text-[var(--muted)]">IP-адрес</dt>
          <dd className="font-mono text-sm sm:text-base">{ip ?? "—"}</dd>
          <dt className="text-[var(--muted)]">Прошивка</dt>
          <dd>
            {firmware.version ? `v${firmware.version}` : "—"}
            {firmware.date && (
              <span className="text-[var(--muted)]"> от {firmware.date}</span>
            )}
          </dd>
          <dt className="text-[var(--muted)]">OTA</dt>
          <dd
            className={
              otaStatus === "failed"
                ? "text-[var(--err)]"
                : otaStatus === "success" || isOtaActive
                  ? "text-[var(--link)]"
                  : ""
            }
          >
            {otaLabel}
          </dd>
        </dl>

        <div className="mt-4 flex flex-wrap items-center gap-x-[22px] gap-y-0 text-base">
          <button
            type="button"
            className="link-action"
            disabled={!online}
            onClick={() => setIsFileModalOpen(true)}
          >
            Файлы
          </button>
          <button
            type="button"
            className="link-action"
            disabled={!online}
            onClick={() => setIsPinModalOpen(true)}
          >
            Пины
          </button>
          <button
            type="button"
            className="link-action"
            disabled={!online || isUploading || isOtaActive}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? "Загружаем прошивку…" : "Обновить прошивку"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".bin"
            className="hidden"
            onChange={handleFirmware}
          />
          {dangerousCommands.map((cmd) => (
            <button
              key={cmd.action}
              type="button"
              className="link-action"
              disabled={!online || busyAction !== null}
              onClick={() => runDangerous(cmd)}
            >
              {busyAction === cmd.action && (
                <Loader2 className="mr-1 size-3.5 animate-spin" aria-hidden />
              )}
              {cmd.title}
            </button>
          ))}
          {onDelete && (
            <button
              type="button"
              className="link-action text-[var(--err)] hover:text-[var(--err)]"
              disabled={isDeleting}
              onClick={() => void handleDelete()}
            >
              {isDeleting ? "Удаляем…" : "Удалить устройство"}
            </button>
          )}
        </div>

        <details className="group/dev mt-8">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-base font-semibold [&::-webkit-details-marker]:hidden">
            Для разработчиков
            <ChevronDown
              className="size-4 text-[var(--muted)] transition-transform group-open/dev:rotate-180"
              aria-hidden
            />
          </summary>
          <div className="mt-3 flex flex-col gap-4">
            <div>
              <p className="mb-2 text-sm text-[var(--muted)]">
                Произвольная команда (JSON в топик{" "}
                <code className="rounded-[5px] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[0.84em]">
                  devices/{device.device_id}/command
                </code>
                )
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  className="font-mono text-sm"
                  spellCheck={false}
                  placeholder='{ "action": "..." }'
                  aria-label="JSON команды"
                />
                <Button
                  variant="outline"
                  disabled={!online || busyAction !== null}
                  onClick={sendCustom}
                  className="shrink-0"
                >
                  Отправить
                </Button>
              </div>
            </div>
            <CommandsReference />
          </div>
        </details>
      </Section>

      <PinManagerModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSend={async (body) => run("pin", body, "Команда отправлена")}
        isSending={busyAction === "pin"}
        latestTelemetry={device.latest}
      />
      <FileManagerModal
        isOpen={isFileModalOpen}
        onClose={() => setIsFileModalOpen(false)}
        onSend={async (body) => run("file", body, "Команда отправлена")}
        isSending={busyAction === "file"}
        latestTelemetry={device.latest}
      />
    </>
  );
}
