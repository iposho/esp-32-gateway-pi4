'use client'

import { useState, useEffect } from 'react'
import { X, RefreshCw, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Telemetry } from '@/lib/types'

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function FileManagerModal({
  isOpen,
  onClose,
  onSend,
  isSending,
  latestTelemetry
}: {
  isOpen: boolean
  onClose: () => void
  onSend: (payload: Record<string, unknown>) => Promise<void>
  isSending: boolean
  latestTelemetry: Telemetry | null
}) {
  const [viewMode, setViewMode] = useState<'list' | 'edit'>('list')
  const [fileList, setFileList] = useState<{name: string, size: number}[]>([])
  const [editingFile, setEditingFile] = useState('')
  const [fileContent, setFileContent] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Обновление состояния из телеметрии
  useEffect(() => {
    if (!isOpen || !latestTelemetry) return

    const payload = latestTelemetry.payload as Record<string, any>

    if (viewMode === 'list' && payload.fs_ls) {
      if (Array.isArray(payload.fs_ls)) {
        setFileList(payload.fs_ls)
        setIsRefreshing(false)
      }
    }

    if (viewMode === 'edit' && payload.fs_file === editingFile && typeof payload.content === 'string') {
      setFileContent(payload.content)
    }
  }, [latestTelemetry, isOpen, viewMode, editingFile])

  // Авто-обновление списка при открытии модалки
  useEffect(() => {
    if (isOpen && viewMode === 'list') {
      handleRefresh()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  if (!isOpen) return null

  const handleRefresh = () => {
    setIsRefreshing(true)
    onSend({ action: 'fs_ls', path: '/' })
  }

  const handleOpenFile = (filename: string) => {
    setEditingFile(filename)
    setFileContent('Загрузка...')
    setViewMode('edit')
    onSend({ action: 'fs_read', path: filename })
  }

  const handleCreateFile = () => {
    setEditingFile('/newfile.txt')
    setFileContent('')
    setViewMode('edit')
  }

  const handleSave = () => {
    if (!editingFile.startsWith('/')) {
      alert('Имя файла должно начинаться со слэша /')
      return
    }
    onSend({ action: 'fs_write', path: editingFile, content: fileContent })
  }

  const handleDelete = () => {
    if (confirm(`Точно удалить ${editingFile}?`)) {
      onSend({ action: 'fs_rm', path: editingFile })
      setViewMode('list')
      setTimeout(() => handleRefresh(), 1000)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Файлы на устройстве"
        className="flex h-[min(760px,92vh)] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--bg)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
          <div className="min-w-0">
            <h3 className="truncate text-[21px] font-bold leading-tight tracking-[-0.012em]">
              Файлы на устройстве
            </h3>
            <p className="mt-1 truncate text-sm text-[var(--muted)]">
              {viewMode === 'list'
                ? `${fileList.length} файлов в LittleFS`
                : <span className="font-mono">{editingFile}</span>}
            </p>
          </div>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={onClose}
            disabled={isSending}
            aria-label="Закрыть"
            title="Закрыть"
          >
            <X />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {viewMode === 'list' ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4 sm:px-5 sm:pb-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[var(--muted)]">Файловая система</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    Ответы приходят асинхронно через MQTT.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleRefresh}
                    disabled={isSending || isRefreshing}
                  >
                    <RefreshCw className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                    Обновить
                  </Button>
                  <Button size="sm" onClick={handleCreateFile} disabled={isSending}>
                    Создать
                  </Button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-[var(--line)]">
                {fileList.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-base text-[var(--muted)]">
                    <p className="font-semibold text-[var(--fg)]">Файлы не загружены</p>
                    <p className="max-w-xs text-sm">
                      Нажмите обновить или дождитесь ответа устройства.
                    </p>
                  </div>
                ) : (
                  <div className="flex max-h-full flex-col gap-0.5 overflow-y-auto p-1.5">
                    {fileList.map((f, i) => (
                      <button
                        key={`${f.name}-${i}`}
                        type="button"
                        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-md px-3 text-left transition-colors hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--link)]"
                        onClick={() => handleOpenFile(f.name)}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-mono text-[15px] font-medium text-[var(--fg)]">
                            {f.name}
                          </span>
                          <span className="text-sm text-[var(--muted)]">
                            Открыть для редактирования
                          </span>
                        </span>
                        <span className="shrink-0 text-sm tabular-nums text-[var(--muted)]">
                          {formatBytes(f.size)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4 sm:px-5 sm:pb-5">
              <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setViewMode('list'); handleRefresh() }}
                  disabled={isSending}
                  className="justify-start sm:w-28"
                >
                  <ArrowLeft className="size-4" />
                  Назад
                </Button>
                <Input
                  value={editingFile}
                  onChange={e => setEditingFile(e.target.value)}
                  className="font-mono text-sm"
                  disabled={isSending}
                  aria-label="Путь файла"
                />
              </div>

              <textarea
                className="min-h-0 flex-1 resize-none rounded-md border border-[var(--line-strong)] bg-[var(--bg)] p-4 font-mono text-sm leading-6 text-[var(--fg)] transition-colors placeholder:text-[var(--faint)] focus-visible:border-[var(--link)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[color-mix(in_srgb,var(--link)_18%,transparent)] disabled:cursor-not-allowed disabled:opacity-50"
                value={fileContent}
                onChange={e => setFileContent(e.target.value)}
                disabled={isSending || fileContent === 'Загрузка...'}
                placeholder="Содержимое файла…"
                spellCheck={false}
                aria-label="Содержимое файла"
              />

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Button variant="destructive" size="sm" onClick={handleDelete} disabled={isSending}>
                  Удалить
                </Button>
                <Button size="sm" onClick={handleSave} disabled={isSending}>
                  Сохранить файл
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
