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
  const [workshops, setWorkshops] = useState<any[]>([])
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
          }),
        }
      )
      const data = await response.json()
      setResult(data)
      try {
        const wr = await apiRequest('/api/v1/workshops')
        if (wr.ok) {
          const wd = await wr.json()
          setWorkshops(wd.data || wd.workshops || [])
        }
      } catch (e) {
        console.error(e)
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">Diagnosis AI</h1>
        <p className="text-[var(--muted-foreground)]">
          Deskripsikan gejala kendaraan Anda dan dapatkan diagnosis bertenaga AI
        </p>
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
        <div className="card border-[var(--accent)] border-2">
          <h2 className="text-xl font-bold mb-4">Hasil Diagnosis</h2>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-[var(--muted-foreground)]">Diagnosis</p>
              <p className="font-medium">{result.diagnosis}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-[var(--muted-foreground)]">Tingkat Keparahan</p>
                <p className="font-medium text-[var(--accent)]">{result.severity}</p>
              </div>
              <div>
                <p className="text-sm text-[var(--muted-foreground)]">Tingkat Kepercayaan</p>
                <p className="font-medium">{(result.confidence_score * 100).toFixed(0)}%</p>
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
      )}

      {workshops.length > 0 && (
        <div className="card mt-6">
          <h2 className="text-xl font-bold mb-4">Rekomendasi Bengkel</h2>
          <div className="grid grid-cols-3 gap-4">
            {workshops.map((w: any) => (
              <div key={w.id} className="border rounded-lg p-3">
                <div className="font-bold">{w.name}</div>
                <div className="text-sm text-[var(--muted-foreground)]">{w.address}</div>
                <div className="mt-2 text-[var(--accent)] font-medium">{w.phone}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
