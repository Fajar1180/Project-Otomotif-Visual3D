'use client'

import { apiRequest } from '../lib/api'
import { useState } from 'react'
export default function DiagnosisPage() {
  const [symptomText, setSymptomsText] = useState('')
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const MAX_SYMPTOM_LENGTH = 500
  const [errorMessage, setErrorMessage] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')
    setLoading(true)

    // Trim and validate symptom text length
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

    // Optional geolocation so backend can return nearest workshops
    const coords = await new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null)
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
        () => resolve(null),
        { timeout: 3000 }
      )
    })

    try {
      const response = await apiRequest(
        '/api/v1/diagnosis/analyze',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            symptom_text: trimmedSymptom,
            vehicle_make: make,
            vehicle_model: model,
            vehicle_year: parseInt(year),
            ...(coords || {}),
          }),
        }
      )
      const data = await response.json()
      setResult(data)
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
            <p className="text-sm text-[var(--muted-foreground)]">Deskripsikan gejala kendaraan Anda</p>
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
              placeholder="Civic"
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
              placeholder="2020"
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
                <p className="font-medium">{result.conclusion}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-[var(--muted-foreground)]">Tingkat Keparahan</p>
                  <p className="font-medium text-[var(--accent)]">{result.severity_level}</p>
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

          {result.recommended_workshops?.length > 0 && (
            <div className="card">
              <h2 className="text-xl font-bold mb-4">Bengkel Terdekat</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {result.recommended_workshops.map((w: any) => (
                  <div key={w.workshop_id} className="border rounded-lg p-3 space-y-1">
                    <div className="font-bold">{w.name}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{w.address}</div>
                    <div className="text-xs text-[var(--muted-foreground)]">
                      {w.distance_km} km · ⭐ {w.rating}
                    </div>
                    <div className="text-sm text-[var(--accent)] font-medium">{w.phone}</div>
                    {w.opnavi_map_url && (
                      <a
                        href={w.opnavi_map_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-sm underline text-[var(--accent)]"
                      >
                        Lihat di Opnavi Maps
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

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
