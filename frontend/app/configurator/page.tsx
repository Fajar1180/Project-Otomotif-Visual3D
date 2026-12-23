'use client'

import { useEffect, useState } from 'react'
import { useConfiguratorStore } from '../store'
import { Vehicle3DViewer } from '@/app/components/Vehicle3DViewer'
import { MotoHologram3D } from '@/app/components/MotoHologram3D'
import { BASE_URL } from '@/app/lib/api'

export default function Configurator3D() {
  const { selectedParts, togglePart, clearParts } = useConfiguratorStore()
  const [taskId, setTaskId] = useState<string | null>(null)
  const [generateLoading, setGenerateLoading] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [showSavedPreview, setShowSavedPreview] = useState(false)
  const [previewSource, setPreviewSource] = useState<'hologram' | 'backend'>('hologram')

  const [yawAngle, setYawAngle] = useState(25)
  const [autoRotate, setAutoRotate] = useState(false)

  const categories = [
    { id: 'wheels', label: 'Wheels', parts: ['Stock', '17" Alloy', '19" Performance'] },
    { id: 'exhaust', label: 'Exhaust', parts: ['Stock', 'Catback', 'Full System'] },
    { id: 'suspension', label: 'Suspension', parts: ['Stock', 'Sport', 'Lowered'] },
    { id: 'body', label: 'Body Kit', parts: ['Stock', 'Sport', 'Aggressive'] },
  ]

  useEffect(() => {
    if (!autoRotate) return
    const timer = window.setInterval(() => {
      setYawAngle((prev) => {
        const next = prev + 1.5
        return next > 180 ? -180 : next
      })
    }, 30)
    return () => window.clearInterval(timer)
  }, [autoRotate])

  const handleGenerate = async () => {
    setGenerateLoading(true)
    setGenerateError(null)
    try {
      const files = ['front', 'back', 'left', 'right'].map((name) => {
        const buf = new ArrayBuffer(16)
        return new File([buf], `${name}.jpg`, { type: 'image/jpeg' })
      })
      const form = new FormData()
      form.append('vehicle_brand', 'Generic')
      form.append('vehicle_model', 'Concept')
      files.forEach((f) => form.append('images', f))

      const res = await fetch(`${BASE_URL}/api/v1/3d/generate`, {
        method: 'POST',
        body: form,
      })
      if (!res.ok) throw new Error('Generate gagal')
      const data = await res.json()
      if (!data?.task_id) throw new Error('Task ID tidak ditemukan')

      setTaskId(data.task_id)
      setPreviewSource('backend')
      setShowSavedPreview(true)
    } catch (e) {
      console.error(e)
      setGenerateError(
        'Generate backend gagal atau belum mengembalikan model valid. Tetap memakai Moto Hologram 3D.'
      )
      setPreviewSource('hologram')
      setShowSavedPreview(true)
    } finally {
      setGenerateLoading(false)
    }
  }

  const handleClearTask = () => {
    setTaskId(null)
    setGenerateError(null)
    setPreviewSource('hologram')
    setShowSavedPreview(true)
  }

  const handleSaveConfiguration = () => {
    const payload = {
      taskId,
      parts: selectedParts,
      savedAt: new Date().toISOString(),
    }
    localStorage.setItem('otomotif_3d_config', JSON.stringify(payload))
    setSavedMessage('Konfigurasi berhasil disimpan.')
    setPreviewSource('hologram')
    setShowSavedPreview(true)
  }

  const isBackendMode = Boolean(taskId) && previewSource === 'backend'

  return (
    <div className="max-w-6xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">3D Configurator</h1>
        <p className="text-[var(--muted-foreground)]">
          Visualize and customize your vehicle in 3D.
        </p>
      </div>

      <div className="card p-4 space-y-2">
        <div className="flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium mb-1 text-[var(--muted-foreground)]">
              Task ID (kosongkan untuk mode Hologram 3D lokal)
            </label>
            <input
              value={taskId ?? ''}
              onChange={(e) => {
                const val = e.target.value.trim()
                setTaskId(val || null)
                setPreviewSource(val ? 'backend' : 'hologram')
              }}
              className="w-full p-2 border border-[var(--border)] rounded-lg text-sm"
              placeholder="task_xxxx"
            />
          </div>
          {taskId && (
            <button
              type="button"
              onClick={handleClearTask}
              className="btn btn-secondary"
            >
              Pakai Hologram 3D
            </button>
          )}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generateLoading}
            className="btn btn-primary disabled:opacity-50"
          >
            {generateLoading ? 'Memproses...' : 'Generate 3D Model'}
          </button>
        </div>
        {generateError && (
          <p className="text-xs text-amber-600">{generateError}</p>
        )}
      </div>

      <div className="grid grid-cols-4 gap-6">
        <div className="col-span-1 space-y-6">
          <div>
            <h3 className="font-bold mb-4">Components</h3>
            <div className="space-y-4">
              {categories.map((cat) => (
                <div key={cat.id} className="card">
                  <p className="font-medium text-sm mb-3 text-[var(--muted-foreground)]">
                    {cat.label}
                  </p>
                  <div className="space-y-2">
                    {cat.parts.map((part, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          togglePart(cat.id, part)
                          setSavedMessage(null)
                        }}
                        className={`w-full p-2 text-sm rounded transition-colors ${
                          selectedParts[cat.id] === part
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-gray-100 hover:bg-gray-200'
                        }`}
                      >
                        {part}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                clearParts()
                setTaskId(null)
                setGenerateError(null)
                setSavedMessage(null)
                setPreviewSource('hologram')
                setShowSavedPreview(false)
                setAutoRotate(false)
                setYawAngle(25)
              }}
              className="btn btn-secondary w-full mt-4"
            >
              Reset All
            </button>
          </div>
        </div>

        <div className="col-span-3 card p-4">
          <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
            <h3 className="font-bold">3D Preview</h3>
            <div className="flex items-center gap-2">
              {taskId && (
                <button
                  type="button"
                  onClick={() =>
                    setPreviewSource((prev) =>
                      prev === 'backend' ? 'hologram' : 'backend'
                    )
                  }
                  className="text-xs px-2.5 py-1 rounded-full border border-cyan-500/40 text-cyan-700 hover:bg-cyan-500/10"
                >
                  {isBackendMode ? 'Tampilkan Hologram 3D' : 'Tampilkan Hasil Task'}
                </button>
              )}
              {showSavedPreview && !isBackendMode && (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-600 border border-cyan-500/30">
                  3D WebGL Active ({Math.round(yawAngle)}°)
                </span>
              )}
            </div>
          </div>

          {isBackendMode && taskId ? (
            <div className="space-y-3">
              <Vehicle3DViewer taskId={taskId} />
              <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)] bg-slate-50 border border-[var(--border)] rounded-lg px-3 py-2">
                <span>
                  Jika kotak biru di atas kosong/tidak ada mesh GLB, klik tombol di kanan untuk kembali ke motor 3D interaktif.
                </span>
                <button
                  type="button"
                  onClick={handleClearTask}
                  className="font-medium text-cyan-700 hover:underline shrink-0 ml-3"
                >
                  Kembali ke Hologram
                </button>
              </div>
            </div>
          ) : showSavedPreview ? (
            <div className="relative flex flex-col justify-between min-h-[470px] rounded-2xl overflow-hidden bg-gradient-to-b from-[#030b17] via-[#061529] to-[#020811] text-cyan-300 border border-cyan-400/35 shadow-[0_0_40px_rgba(34,211,238,0.18)] p-5">
              <div className="flex items-center justify-between text-[11px] tracking-widest uppercase text-cyan-300/80">
                <span>Drag di area motor untuk memutar 360°</span>
                <span className="text-emerald-300">● {Math.round(yawAngle)}°</span>
              </div>

              <MotoHologram3D
                yawAngle={yawAngle}
                autoRotate={autoRotate}
                onYawChange={setYawAngle}
                onStopAutoRotate={() => setAutoRotate(false)}
                selectedParts={selectedParts}
              />

              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center gap-3 bg-cyan-950/60 border border-cyan-400/25 rounded-xl px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setAutoRotate((prev) => !prev)}
                    className="text-xs px-3 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 transition-colors"
                  >
                    {autoRotate ? 'Stop Putar' : 'Auto Putar'}
                  </button>

                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={Math.round(yawAngle)}
                    onChange={(e) => {
                      setAutoRotate(false)
                      setYawAngle(Number(e.target.value))
                    }}
                    aria-label="Sudut putar motor"
                    className="flex-1 min-w-[140px] accent-cyan-400"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setAutoRotate(false)
                      setYawAngle(0)
                    }}
                    className="text-xs px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-cyan-300 border border-cyan-400/25 transition-colors"
                  >
                    Reset 0°
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {Object.entries(selectedParts).map(([cat, part]) => (
                    <span
                      key={cat}
                      className="text-xs px-3 py-1 rounded-full bg-cyan-950/80 text-cyan-200 border border-cyan-400/35"
                    >
                      <strong className="uppercase text-cyan-400">{cat}:</strong> {part}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-96 text-[var(--muted-foreground)]">
              <div className="text-4xl mb-2">🏍️</div>
              <p className="text-sm">Klik Save Configuration atau Generate 3D Model untuk memulai preview</p>
            </div>
          )}
        </div>
      </div>

      {Object.keys(selectedParts).length > 0 && (
        <div className="card border-[var(--accent)] border-2">
          <h3 className="font-bold mb-4">Your Configuration</h3>
          <div className="grid grid-cols-2 gap-4">
            {Object.entries(selectedParts).map(([cat, part]) => (
              <div key={cat} className="flex justify-between">
                <span className="text-sm text-[var(--muted-foreground)]">{cat}</span>
                <span className="font-medium">{part}</span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSaveConfiguration}
            className="btn btn-primary w-full mt-4"
          >
            Save Configuration
          </button>
          {savedMessage && (
            <p className="text-sm text-green-600 mt-2">{savedMessage}</p>
          )}
        </div>
      )}
    </div>
  )
}
