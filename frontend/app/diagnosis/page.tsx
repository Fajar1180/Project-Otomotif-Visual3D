'use client'

import dynamic from 'next/dynamic'
import { apiRequest } from '../lib/api'
import { useMemo, useState } from 'react'
import type { Workshop } from '../components/NearbyWorkshopMap'

const NearbyWorkshopMap = dynamic(
  () => import('../components/NearbyWorkshopMap').then((m) => m.NearbyWorkshopMap),
  {
    ssr: false,
    loading: () => <p className="text-sm text-[var(--muted-foreground)]">Memuat peta...</p>,
  }
)

// Fallback area Sukasari / Bandung / Cimahi jika koordinat dari backend belum ada
const FALLBACK_COORDS = [
  { lat: -6.8541, lng: 107.5952 },
  { lat: -6.8856, lng: 107.5413 },
  { lat: -6.9147, lng: 107.6098 },
  { lat: -6.9242, lng: 107.6352 },
]

const SEVERITY_CONFIG: Record<string, { label: string; className: string }> = {
  LOW: { label: 'Rendah', className: 'text-emerald-400' },
  MEDIUM: { label: 'Sedang', className: 'text-amber-400' },
  HIGH: { label: 'Tinggi', className: 'text-orange-400' },
  CRITICAL: { label: 'Kritis / Darurat', className: 'text-red-400' },
  WORKSHOP_REQUIRED: { label: 'Perlu ke Bengkel', className: 'text-amber-400' },
}

function getSeverityDisplay(raw?: string) {
  if (!raw) return { label: '-', className: 'text-[var(--accent)]' }
  const normalized = raw.trim().toUpperCase()
  return (
    SEVERITY_CONFIG[normalized] ?? {
      label: raw.replace(/_/g, ' '),
      className: 'text-[var(--accent)]',
    }
  )
}

export default function DiagnosisPage() {
  const [symptomText, setSymptomsText] = useState('')
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<string | null>(null)
  const MAX_SYMPTOM_LENGTH = 500
  const [errorMessage, setErrorMessage] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')
    setLoading(true)

    const trimmedSymptom = symptomText.trim()
    if (!trimmedSymptom) {
      setLoading(false)
      return
    }
    if (trimmedSymptom.length > MAX_SYMPTOM_LENGTH) {
      setLoading(false)
      setErrorMessage(`Deskripsi gejala terlalu panjang (maksimal ${MAX_SYMPTOM_LENGTH} karakter)`)
      return
    }

    const coords = await new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null)
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
        () => resolve(null),
        { timeout: 3000 }
      )
    })

    try {
      const parsedYear = parseInt(year, 10)
      const response = await apiRequest('/api/v1/diagnosis/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptom_text: trimmedSymptom,
          vehicle_make: make,
          vehicle_model: model,
          vehicle_year: Number.isFinite(parsedYear) ? parsedYear : undefined,
          ...(coords || {}),
        }),
      })
      const data = await response.json()
      setResult(data)
      const firstId = data?.recommended_workshops?.[0]?.workshop_id ?? null
      setSelectedWorkshopId(firstId ? String(firstId) : null)
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const trackClick = (keyword: string) => {
    apiRequest('/api/v1/parts/purchase-links/click', {
      method: 'POST',
      body: JSON.stringify({ keyword, platform: 'google' }),
    }).catch(() => {})
  }

  const mapWorkshops: Workshop[] = useMemo(() => {
    const rawList = Array.isArray(result?.recommended_workshops)
      ? result.recommended_workshops
      : []

    return rawList.map((w: any, idx: number) => {
      const fallback = FALLBACK_COORDS[idx % FALLBACK_COORDS.length]
      const lat = Number(w.lat ?? w.latitude ?? fallback.lat)
      const lng = Number(w.lng ?? w.longitude ?? fallback.lng)

      return {
        id: String(w.workshop_id ?? w.id ?? `ws-${idx}`),
        name: w.name ?? 'Bengkel Mitra',
        address: w.address ?? 'Bandung / Cimahi',
        lat: Number.isFinite(lat) ? lat : fallback.lat,
        lng: Number.isFinite(lng) ? lng : fallback.lng,
        rating: typeof w.rating === 'number' ? w.rating : undefined,
        specialty: w.specialty ?? w.phone ?? 'Servis Umum',
        phone: w.phone,
      }
    })
  }, [result])

  const severityDisplay = getSeverityDisplay(result?.severity_level)

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center py-8 px-4">
      <div className="w-full max-w-2xl space-y-8">
        <div className="rounded-xl p-6 bg-gradient-to-r from-emerald-50 to-blue-50 border border-emerald-100/50">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-[var(--accent)]/10 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-[var(--accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold">Diagnosis AI</h1>
              <p className="text-sm text-[var(--muted-foreground)]">Deskripsikan gejala motor Anda</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="dx-symptom" className="block font-medium mb-2">Deskripsikan Gejala</label>
            <textarea
              id="dx-symptom"
              value={symptomText}
              onChange={(e) => setSymptomsText(e.target.value)}
              placeholder="mis., Mesin berbunyi 'knocking' saat percepatan..."
              className="w-full p-4 border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              rows={5}
            />
            {errorMessage && (
              <div className="mt-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
                {errorMessage}
              </div>
            )}
            <p className={`text-xs mt-1 text-right ${
              symptomText.length >= MAX_SYMPTOM_LENGTH ? 'text-red-600 font-semibold' :
              symptomText.length >= MAX_SYMPTOM_LENGTH * 0.9 ? 'text-amber-600' :
              'text-[var(--muted-foreground)]'
            }`}>
              {symptomText.length}/{MAX_SYMPTOM_LENGTH}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="dx-make" className="block font-medium mb-2">Merek</label>
              <input
                id="dx-make"
                type="text"
                value={make}
                onChange={(e) => setMake(e.target.value)}
                placeholder="Honda"
                className="w-full p-2 border border-[var(--border)] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="dx-model" className="block font-medium mb-2">Model</label>
              <input
                id="dx-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="CB100"
                className="w-full p-2 border border-[var(--border)] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="dx-year" className="block font-medium mb-2">Tahun</label>
              <input
                id="dx-year"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="1975"
                className="w-full p-2 border border-[var(--border)] rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !symptomText || symptomText.trim().length === 0}
            className="btn btn-primary w-full disabled:opacity-50"
          >
            {loading ? 'Menganalisis...' : 'Dapatkan Diagnosis'}
          </button>
          {!loading && !symptomText.trim() && (
            <p className="text-xs text-[var(--muted-foreground)] text-center">
              Isi deskripsi gejala dulu untuk memulai diagnosis.
            </p>
          )}
        </form>

        {result && (
          <>
            <div className="card-hover border-l-4 border-l-[var(--accent)]">
              <h2 className="text-xl font-bold mb-4">Hasil Diagnosis</h2>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-[var(--muted-foreground)]">Diagnosis</p>
                  <p className="font-medium">{result.conclusion || '-'}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-[var(--muted-foreground)]">Tingkat Keparahan</p>
                    <p className={`font-medium ${severityDisplay.className}`}>
                      {severityDisplay.label}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-[var(--muted-foreground)]">Tingkat Kepercayaan</p>
                    <p className="font-medium">{((result.confidence_score ?? 0) * 100).toFixed(0)}%</p>
                  </div>
                </div>
                {result.repair_steps && (
                  <div>
                    <p className="text-sm text-[var(--muted-foreground)] mb-2">Langkah Perbaikan</p>
                    <ul className="space-y-2">
                      {result.repair_steps.map((step: any, i: number) => (
                        <li key={i} className="flex gap-3">
                          <span className="font-bold text-[var(--accent)]">{step.step}.</span>
                          <span>{step.description}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <div className="card space-y-4">
              <h2 className="text-xl font-bold">Bengkel Terdekat</h2>
              <NearbyWorkshopMap
                workshops={mapWorkshops}
                selectedWorkshopId={selectedWorkshopId}
                onSelectWorkshop={(w) => setSelectedWorkshopId(w.id)}
                radiusMeters={8000}
              />
            </div>

            {result.recommended_parts?.length > 0 && (
              <div className="card">
                <h2 className="text-xl font-bold mb-4">Cari Sparepart</h2>
                <ul className="space-y-3">
                  {result.recommended_parts.map((p: any) => (
                    <li key={p.part_id} className="border rounded-lg p-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-bold">{p.part_name}</div>
                        <div className="text-xs text-[var(--muted-foreground)]">
                          {p.brand} · Estimasi Rp {p.price_estimate}
                        </div>
                      </div>
                      <a
                        href={p.search_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackClick(p.search_keyword || p.part_name)}
                        className="btn btn-primary shrink-0"
                      >
                        Cari di Google
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}