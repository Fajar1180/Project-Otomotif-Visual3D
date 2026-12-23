'use client'

import { apiRequest } from '@/lib/api'
import { useState, useEffect } from 'react'

interface WorkshopRecommendation {
  workshop_id: string
  name: string
  address: string
  distance_km: number
  rating: number
  phone: string
  maps_url: string
}

interface DiagnosisResult {
  diagnosis_id: string
  conclusion: string
  severity_level: 'DIY_EASY' | 'DIY_HARD' | 'WORKSHOP_REQUIRED'
  confidence_score: number
  technical_explanation: string
  repair_steps: Array<{ step: number; description: string }>
  recommended_parts: any[]
  recommended_workshops: WorkshopRecommendation[]
  alternatives: Array<{ title: string; severity_level: string; confidence_score: number }>
}

export default function DiagnosisPage() {
  const [symptomText, setSymptomsText] = useState('')
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<DiagnosisResult | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLng, setUserLng] = useState<number | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)

  const MAX_SYMPTOM_LENGTH = 500

  // Get user location on mount for workshop recommendations
  useEffect(() => {
    if (!navigator.geolocation) return

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLat(pos.coords.latitude)
        setUserLng(pos.coords.longitude)
      },
      (err) => {
        setLocationError(`Lokasi tidak tersedia: ${err.message}. Rekomendasi bengkel mungkin tidak akurat.`)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    )
  }, [])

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

    try {
      const response = await apiRequest('/api/v1/diagnosis/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptom_text: trimmedSymptom,
          vehicle_make: make,
          vehicle_model: model,
          vehicle_year: parseInt(year) || undefined,
          latitude: userLat,
          longitude: userLng,
        }),
      })
      const data = await response.json()
      setResult(data)
    } catch (error) {
      console.error('Error:', error)
      setErrorMessage('Gagal menganalisis diagnosis. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  const openNavigation = (workshop: WorkshopRecommendation) => {
    window.open(workshop.maps_url, '_blank', 'noopener,noreferrer')
  }

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case 'DIY_EASY': return { label: 'Mudah (DIY)', color: 'text-green-600', bg: 'bg-green-50' }
      case 'DIY_HARD': return { label: 'Sulit (DIY)', color: 'text-amber-600', bg: 'bg-amber-50' }
      case 'WORKSHOP_REQUIRED': return { label: 'Butuh Bengkel', color: 'text-red-600', bg: 'bg-red-50' }
      default: return { label: severity, color: 'text-gray-600', bg: 'bg-gray-50' }
    }
  }

  return (
    <main className="responsive-container space-y-8 py-8">
      <div className="rounded-xl p-6 bg-gradient-to-r from-[var(--accent)]/10 to-[var(--accent-dim)]/10 border border-[var(--accent)]/20">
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

      {locationError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800 text-sm flex items-center gap-2">
          <span>⚠️</span>
          <span>{locationError}</span>
        </div>
      )}

      {result && (
        <div className="card-hover border-l-4 border-l-[var(--accent)]">
          <h2 className="text-xl font-bold mb-4">Hasil Diagnosis</h2>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-[var(--muted-foreground)]">Kesimpulan</p>
              <p className="font-medium">{result.conclusion}</p>
            </div>

            <div>
              <p className="text-sm text-[var(--muted-foreground)]">Penjelasan Teknis</p>
              <p className="text-[var(--foreground)]">{result.technical_explanation}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className={`p-3 rounded-lg ${getSeverityLabel(result.severity_level).bg}`}>
                <p className="text-sm text-[var(--muted-foreground)]">Tingkat Keparahan</p>
                <p className={`font-medium ${getSeverityLabel(result.severity_level).color}`}>
                  {getSeverityLabel(result.severity_level).label}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[var(--accent)]/10">
                <p className="text-sm text-[var(--muted-foreground)]">Tingkat Kepercayaan</p>
                <p className="font-medium text-[var(--accent)]">
                  {(result.confidence_score * 100).toFixed(0)}%
                </p>
              </div>
            </div>

            {result.repair_steps && result.repair_steps.length > 0 && (
              <div>
                <p className="text-sm text-[var(--muted-foreground)] mb-2">Langkah Perbaikan</p>
                <ul className="space-y-2">
                  {result.repair_steps.map((step, i) => (
                    <li key={i} className="flex gap-3 p-3 bg-[var(--muted)]/50 rounded-lg">
                      <span className="font-bold text-[var(--accent)] flex-shrink-0">{step.step}.</span>
                      <span>{step.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.recommended_parts && result.recommended_parts.length > 0 && (
              <div>
                <p className="text-sm text-[var(--muted-foreground)] mb-2">Rekomendasi Spare Part</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.recommended_parts.slice(0, 5).map((part: any, i: number) => (
                    <div key={i} className="border border-[var(--border)] rounded-lg p-3 bg-[var(--surface)]">
                      <div className="font-medium">{part.part_name}</div>
                      <div className="text-sm text-[var(--muted-foreground)]">{part.brand}</div>
                      <div className="text-sm font-medium text-[var(--accent)] mt-1">Rp {part.price_estimate}</div>
                      {part.shopee_affiliate_link && (
                        <a
                          href={part.shopee_affiliate_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[var(--accent)] hover:underline mt-1 inline-block"
                        >
                          Lihat di Shopee →
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.alternatives && result.alternatives.length > 0 && (
              <div>
                <p className="text-sm text-[var(--muted-foreground)] mb-2">Diagnosis Alternatif</p>
                <ul className="space-y-2">
                  {result.alternatives.map((alt, i) => (
                    <li key={i} className="p-3 border border-[var(--border)] rounded-lg bg-[var(--surface)]">
                      <div className="font-medium">{alt.title}</div>
                      <div className="text-xs text-[var(--muted-foreground)] flex gap-4 mt-1">
                        <span>Severity: {alt.severity_level}</span>
                        <span>Confidence: {(alt.confidence_score * 100).toFixed(0)}%</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.severity_level === 'WORKSHOP_REQUIRED' && result.recommended_workshops && result.recommended_workshops.length > 0 && (
              <div className="border-t border-[var(--border)] pt-4 mt-4">
                <h3 className="text-lg font-bold mb-3 flex items-center gap-2 text-[var(--accent)]">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 5-5 5-5 2.5 0 4.5.5 6 2 1.5 1.5 2 3.5 2 5 0 1.5-.5 3-1.343 4.343z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 19v3m0 0H9m3 0h3" />
                  </svg>
                  Bengkel Terdekat (via Opnavi Maps)
                </h3>
                <p className="text-sm text-[var(--muted-foreground)] mb-3">
                  Berdasarkan lokasi Anda, berikut bengkel dalam radius 25km yang direkomendasikan:
                </p>
                <div className="space-y-3">
                  {result.recommended_workshops.map((w: WorkshopRecommendation) => (
                    <div key={w.workshop_id} className="border border-[var(--border)] rounded-lg p-4 bg-[var(--surface)] hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-semibold">{w.name}</h4>
                            {w.rating > 0 && (
                              <span className="flex items-center gap-1 text-amber-600 text-sm font-medium">
                                ⭐ {w.rating.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-[var(--muted-foreground)]">{w.address}</p>
                          <div className="flex items-center gap-3 mt-2 text-xs text-[var(--muted-foreground)]">
                            <span>📍 {w.distance_km.toFixed(1)} km</span>
                            {w.phone !== '-' && <span>📞 {w.phone}</span>}
                          </div>
                        </div>
                        <button
                          onClick={() => openNavigation(w)}
                          className="flex-shrink-0 px-4 py-2 bg-[var(--accent)] text-white rounded-lg font-medium hover:bg-[var(--accent)]/90 transition-colors whitespace-nowrap"
                          aria-label={`Navigasi ke ${w.name}`}
                        >
                          🧭 Navigasi
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[var(--muted-foreground)] mt-2">
                  Data bengkel dari Opnavi Maps Platform. Klik "Navigasi" untuk membuka turn-by-turn navigation.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}