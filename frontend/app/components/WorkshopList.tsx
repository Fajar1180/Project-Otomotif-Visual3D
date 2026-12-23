'use client'

import { OpnaviWorkshop } from '@/hooks/useOpnaviWorkshops'

interface WorkshopListProps {
  workshops: OpnaviWorkshop[]
  selectedWorkshop: OpnaviWorkshop | null
  onSelect: (w: OpnaviWorkshop) => void
  onNavigate: (w: OpnaviWorkshop) => void
  sortBy: 'distance' | 'rating'
  onSortChange: (sort: 'distance' | 'rating') => void
}

export function WorkshopList({
  workshops,
  selectedWorkshop,
  onSelect,
  onNavigate,
  sortBy,
  onSortChange,
}: WorkshopListProps) {
  const sorted = [...workshops].sort((a, b) => {
    if (sortBy === 'distance') {
      return a.distance_km - b.distance_km
    }
    return (b.rating || 0) - (a.rating || 0)
  })

  return (
    <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">
          Bengkel Ditemukan: {workshops.length}
        </h3>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-[var(--muted-foreground)]">Urutkan:</span>
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as 'distance' | 'rating')}
            className="border border-[var(--border)] rounded px-2 py-1 bg-[var(--surface)] text-sm text-[var(--text-primary)]"
            aria-label="Urutkan bengkel"
          >
            <option value="distance">Jarak (terdekat)</option>
            <option value="rating">Rating (tertinggi)</option>
          </select>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="text-center py-8 text-[var(--muted-foreground)]">
          Tidak ada bengkel ditemukan dalam radius ini.
        </div>
      ) : (
        sorted.map((w) => (
          <WorkshopCard
            key={w.opnavi_id}
            workshop={w}
            isSelected={selectedWorkshop?.opnavi_id === w.opnavi_id}
            onClick={() => onSelect(w)}
            onNavigate={() => onNavigate(w)}
          />
        ))
      )}
    </div>
  )
}

function WorkshopCard({
  workshop,
  isSelected,
  onClick,
  onNavigate,
}: {
  workshop: OpnaviWorkshop
  isSelected: boolean
  onClick: () => void
  onNavigate: () => void
}) {
  const typeLabels: Record<string, string> = {
    car_repair: 'Bengkel Reparasi',
    car_dealer: 'Dealer Resmi',
    car_wash: 'Cuci Mobil',
    gas_station: 'SPBU',
    parking: 'Tempat Parkir',
    car_rental: 'Rental Mobil',
  }

  return (
    <div
      onClick={onClick}
      className={`group cursor-pointer transition-all border rounded-lg p-4 bg-[var(--surface)] ${
        isSelected
          ? 'border-[var(--accent)] bg-[var(--accent)]/5 ring-2 ring-[var(--accent)]/20'
          : 'border-[var(--border)] hover:border-[var(--accent)]/50 hover:shadow-md'
      }`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center text-white font-bold ${
            isSelected ? 'bg-[var(--accent)]' : 'bg-[var(--muted)]'
          }`}
          aria-hidden="true"
        >
          {workshop.name.charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-medium truncate">{workshop.name}</h4>
            {workshop.rating && (
              <span className="flex-shrink-0 flex items-center gap-1 text-amber-600 text-sm font-medium">
                ⭐ {workshop.rating.toFixed(1)}
              </span>
            )}
          </div>

          <p className="text-sm text-[var(--muted-foreground)] truncate mt-1">
            {workshop.address}
          </p>

          <div className="flex items-center gap-3 mt-2 text-xs text-[var(--muted-foreground)]">
            <span className="flex items-center gap-1">
              📍 {workshop.distance_km.toFixed(1)} km
            </span>
            {workshop.phone && (
              <span className="flex items-center gap-1">📞 {workshop.phone}</span>
            )}
          </div>

          {workshop.types.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {workshop.types.slice(0, 3).map((t: string) => (
                <span
                  key={t}
                  className="px-2 py-0.5 text-xs bg-[var(--muted)] rounded text-[var(--muted-foreground)]"
                >
                  {typeLabels[t] || t}
                </span>
              ))}
              {workshop.types.length > 3 && (
                <span className="px-2 py-0.5 text-xs bg-[var(--muted)] rounded text-[var(--muted-foreground)]">
                  +{workshop.types.length - 3} lainnya
                </span>
              )}
            </div>
          )}
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation()
            onNavigate()
          }}
          className="flex-shrink-0 ml-2 px-3 py-1.5 text-sm font-medium text-white bg-[var(--accent)] rounded-lg hover:bg-[var(--accent)]/90 transition-colors"
          aria-label={`Navigasi ke ${workshop.name}`}
        >
          Navigasi
        </button>
      </div>

      {isSelected && (
        <div className="mt-3 pt-3 border-t border-[var(--accent)]/20 text-sm text-[var(--accent)]">
          <p className="font-medium">Dipilih - Klik "Navigasi" untuk membuka turn-by-turn navigation</p>
        </div>
      )}
    </div>
  )
}