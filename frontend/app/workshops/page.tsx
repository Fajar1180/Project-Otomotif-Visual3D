'use client'

import { useState, useEffect } from 'react'
import { useOpnaviWorkshops, OpnaviWorkshop } from '@/hooks/useOpnaviWorkshops'
import { WorkshopMap } from '@/components/WorkshopMap'
import { WorkshopList } from '@/components/WorkshopList'

export default function WorkshopsPage() {
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLng, setUserLng] = useState<number | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [selectedWorkshop, setSelectedWorkshop] = useState<OpnaviWorkshop | null>(null)
  const [sortBy, setSortBy] = useState<'distance' | 'rating'>('distance')
  const [viewMode, setViewMode] = useState<'list' | 'map' | 'split'>('split')
  const [searchKeyword, setSearchKeyword] = useState('')

  const {
    workshops,
    loading,
    error,
    refetch,
  } = useOpnaviWorkshops({
    latitude: userLat ?? undefined,
    longitude: userLng ?? undefined,
    radius_km: 25,
    keyword: searchKeyword || undefined,
  })

  // Get user location on mount
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation tidak didukung browser ini')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLat(pos.coords.latitude)
        setUserLng(pos.coords.longitude)
        setLocationError(null)
      },
      (err) => {
        setLocationError(`Gagal mendapatkan lokasi: ${err.message}. Izinkan akses lokasi atau cari manual.`)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }, [])

  const handleNavigate = (workshop: OpnaviWorkshop) => {
    // Open Opnavi navigation in new tab
    const navUrl = `https://map.opnavi.com/navigate?origin=${userLat},${userLng}&destination=${workshop.latitude},${workshop.longitude}&mode=driving`
    window.open(navUrl, '_blank', 'noopener,noreferrer')
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    refetch()
  }

  if (loading && workshops.length === 0) {
    return (
      <main className="responsive-container py-6 lg:py-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Pencari Bengkel</h1>
          <p className="text-[var(--muted-foreground)]">
            Temukan bengkel terdekat via Opnavi Maps Platform
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="border border-[var(--border)] rounded-lg p-4 bg-[var(--surface)] animate-pulse space-y-3">
              <div className="h-4 w-2/3 rounded bg-[var(--muted)]" />
              <div className="h-3 w-full rounded bg-[var(--muted)]" />
              <div className="h-3 w-1/2 rounded bg-[var(--muted)]" />
            </div>
          ))}
        </div>
      </main>
    )
  }

  return (
    <main className="responsive-container py-6 lg:py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Pencari Bengkel</h1>
        <p className="text-[var(--muted-foreground)]">
          Temukan bengkel terdekat dalam radius 25km via Opnavi Maps Platform
        </p>
      </div>

      {locationError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800 text-sm flex items-center gap-2">
          <span>⚠️</span>
          <span>{locationError}</span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* Search & Controls */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <form onSubmit={handleSearch} className="flex-1 max-w-md">
          <div className="relative">
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Cari bengkel (nama, spesialisasi)..."
              className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm placeholder-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              aria-label="Cari bengkel"
            />
          </div>
        </form>

        <div className="flex items-center gap-2">
          <div className="flex border border-[var(--border)] rounded-lg overflow-hidden bg-[var(--surface)]">
            {(['list', 'map', 'split'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 text-sm transition-colors ${
                  viewMode === mode
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
                aria-pressed={viewMode === mode}
              >
                {mode === 'list' && '📋 Daftar'}
                {mode === 'map' && '🗺️ Peta'}
                {mode === 'split' && '⊞ Split'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="grid gap-6">
        {viewMode !== 'list' && userLat && userLng && (
          <div className="lg:col-span-2">
            <WorkshopMap
              workshops={workshops}
              selectedWorkshop={selectedWorkshop}
              onSelect={setSelectedWorkshop}
              userLat={userLat}
              userLng={userLng}
            />
          </div>
        )}

        {(viewMode === 'list' || viewMode === 'split') && (
          <div className={viewMode === 'split' ? 'lg:col-span-1' : 'lg:col-span-2'}>
            <WorkshopList
              workshops={workshops}
              selectedWorkshop={selectedWorkshop}
              onSelect={setSelectedWorkshop}
              onNavigate={handleNavigate}
              sortBy={sortBy}
              onSortChange={setSortBy}
            />
          </div>
        )}

        {viewMode === 'map' && (!userLat || !userLng) && (
          <div className="text-center py-12 text-[var(--muted-foreground)]">
            <p>Peta memerlukan akses lokasi. Izinkan akses lokasi di browser atau cari manual.</p>
          </div>
        )}
      </div>

      {/* Selected Workshop Detail */}
      {selectedWorkshop && (
        <div className="border border-[var(--accent)]/20 bg-[var(--accent)]/5 rounded-lg p-4">
          <h3 className="font-semibold mb-2 flex items-center gap-2">
            <span className="text-[var(--accent)]">▸</span>
            Detail Bengkel Terpilih: {selectedWorkshop.name}
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 text-sm">
            <div>
              <span className="text-[var(--muted-foreground)]">Alamat: </span>
              {selectedWorkshop.address}
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">Jarak: </span>
              {selectedWorkshop.distance_km.toFixed(1)} km
            </div>
            {selectedWorkshop.phone && (
              <div>
                <span className="text-[var(--muted-foreground)]">Telepon: </span>
                {selectedWorkshop.phone}
              </div>
            )}
            {selectedWorkshop.rating && (
              <div>
                <span className="text-[var(--muted-foreground)]">Rating: </span>
                ⭐ {selectedWorkshop.rating.toFixed(1)}
              </div>
            )}
            <div className="sm:col-span-2">
              <span className="text-[var(--muted-foreground)]">Spesialisasi: </span>
              {selectedWorkshop.types.length > 0
                ? selectedWorkshop.types.map((t: string, i: number) => (
                    <span key={i} className="inline-block px-2 py-0.5 mr-1 mb-1 text-xs bg-[var(--accent)]/10 text-[var(--accent)] rounded">
                      {t.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}
                    </span>
                  ))
                : '-'}
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <button
                onClick={() => handleNavigate(selectedWorkshop)}
                className="px-4 py-2 bg-[var(--accent)] text-white rounded-lg font-medium hover:bg-[var(--accent)]/90 transition-colors"
              >
                🧭 Buka Navigasi Turn-by-Turn
              </button>
              <a
                href={`https://maps.google.com/?q=${selectedWorkshop.latitude},${selectedWorkshop.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 border border-[var(--border)] bg-[var(--surface)] rounded-lg font-medium hover:bg-[var(--surface-hover)] transition-colors"
              >
                📍 Buka di Google Maps
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}