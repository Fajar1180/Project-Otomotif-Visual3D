'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export interface Workshop {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  rating?: number
  specialty?: string
  phone?: string
  isMotorcycle?: boolean
}

interface NearbyWorkshopMapProps {
  workshops: Workshop[]
  selectedWorkshopId?: string | null
  onSelectWorkshop?: (workshop: Workshop) => void
  radiusMeters?: number
}

// Default fallback: Bandung / Cimahi area
const DEFAULT_CENTER = { lat: -6.9039, lng: 107.6186 }

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

const EXCLUDED_NAME_PATTERNS = [
  /\b(astra credit|fif|wom|baf|adira|muf|oto|leasing|finance|kredit|bank|pegadaian|asuransi)\b/i,
  /\b(stiker|sticker|wrapping|scotlet|skotlet|cutting|decal|variasi.*pasang|pasang.*stiker)\b/i,
  /\b(showroom|dealer.*mobil|jual beli)\b/i,
]

function isNonWorkshopEntry(name: string, tags: Record<string, string>) {
  if (EXCLUDED_NAME_PATTERNS.some((re) => re.test(name))) return true
  const office = (tags.office || '').toLowerCase()
  const amenity = (tags.amenity || '').toLowerCase()
  if (['financial', 'insurance', 'company'].includes(office)) return true
  if (['bank', 'atm', 'bureau_de_change'].includes(amenity)) return true
  return false
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (v: number) => (v * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function formatOsmAddress(tags: Record<string, string>) {
  const parts = [
    tags['addr:street'],
    tags['addr:housenumber'],
    tags['addr:subdistrict'] || tags['addr:village'] || tags['addr:neighbourhood'],
    tags['addr:city'] || tags['addr:regency'],
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : 'Sekitar lokasi kamu (OpenStreetMap)'
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function NearbyWorkshopMap({
  workshops,
  selectedWorkshopId,
  onSelectWorkshop,
  radiusMeters = 5000,
}: NearbyWorkshopMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)
  const onSelectRef = useRef(onSelectWorkshop)
  onSelectRef.current = onSelectWorkshop

  const [userPos, setUserPos] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER)
  const [locStatus, setLocStatus] = useState<'idle' | 'locating' | 'ready' | 'fallback'>('idle')
  const [query, setQuery] = useState('')
  const [motoOnly, setMotoOnly] = useState(true)

  const [osmWorkshops, setOsmWorkshops] = useState<Workshop[]>([])
  const [loadingNearby, setLoadingNearby] = useState(false)
  const [nearbyError, setNearbyError] = useState<string | null>(null)
  const [sourceMode, setSourceMode] = useState<'auto' | 'backend'>('auto')
  const [refreshTick, setRefreshTick] = useState(0)

  const requestUserLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocStatus('fallback')
      setRefreshTick((t) => t + 1)
      return
    }
    setLocStatus('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocStatus('ready')
        setRefreshTick((t) => t + 1)
      },
      () => {
        setLocStatus('fallback')
        setRefreshTick((t) => t + 1)
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  useEffect(() => {
    requestUserLocation()
  }, [])

  // Cari bengkel terdekat otomatis dari OpenStreetMap (Overpass API)
  useEffect(() => {
    let cancelled = false

    async function fetchNearbyWorkshops() {
      setLoadingNearby(true)
      setNearbyError(null)

      const overpassQuery = `
        [out:json][timeout:12];
        (
          node["shop"="motorcycle"](around:${radiusMeters},${userPos.lat},${userPos.lng});
          way["shop"="motorcycle"](around:${radiusMeters},${userPos.lat},${userPos.lng});
          node["amenity"="motorcycle_repair"](around:${radiusMeters},${userPos.lat},${userPos.lng});
          way["amenity"="motorcycle_repair"](around:${radiusMeters},${userPos.lat},${userPos.lng});
          node["service:vehicle:motorcycle"="yes"](around:${radiusMeters},${userPos.lat},${userPos.lng});
          node["shop"="car_repair"](around:${radiusMeters},${userPos.lat},${userPos.lng});
          way["shop"="car_repair"](around:${radiusMeters},${userPos.lat},${userPos.lng});
        );
        out center 40;
      `

      for (const endpoint of OVERPASS_ENDPOINTS) {
        try {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 9000)

          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
            body: overpassQuery,
            signal: controller.signal,
          })
          clearTimeout(timer)

          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const data = await res.json()

          const seen = new Set<string>()
          const mapped: Workshop[] = (Array.isArray(data?.elements) ? data.elements : [])
            .map((el: any, idx: number): Workshop | null => {
              const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat
              const lng = typeof el.lon === 'number' ? el.lon : el.center?.lon
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null

              const tags: Record<string, string> = el.tags || {}
              const name = (tags.name || tags['name:id'] || 'Bengkel Sekitar').trim()
              if (isNonWorkshopEntry(name, tags)) return null

              const key = `${name.toLowerCase()}-${lat.toFixed(4)}-${lng.toFixed(4)}`
              if (seen.has(key)) return null
              seen.add(key)

              const isMotorcycle =
                tags.shop === 'motorcycle' ||
                tags.amenity === 'motorcycle_repair' ||
                tags['service:vehicle:motorcycle'] === 'yes' ||
                /\b(motor|ahass|yamaha|bengkel motor|servis motor|vespa|kawasaki|suzuki)\b/i.test(
                  name
                )

              const specialty = isMotorcycle
                ? 'Bengkel Motor'
                : tags.shop === 'car_repair'
                ? 'Servis Mobil / Umum'
                : 'Bengkel'

              return {
                id: `osm-${el.type}-${el.id ?? idx}`,
                name,
                address: formatOsmAddress(tags),
                lat,
                lng,
                specialty,
                phone: tags.phone || tags['contact:phone'] || tags['contact:mobile'],
                isMotorcycle,
              }
            })
            .filter((item: Workshop | null): item is Workshop => item !== null)

          if (!cancelled) {
            setOsmWorkshops(mapped)
            setLoadingNearby(false)
          }
          return
        } catch {
          // Coba mirror Overpass berikutnya tanpa melempar unhandled error
        }
      }

      if (!cancelled) {
        setOsmWorkshops([])
        setNearbyError('Pencarian otomatis OSM sedang sibuk; menampilkan data rekomendasi.')
        setLoadingNearby(false)
      }
    }

    fetchNearbyWorkshops()

    return () => {
      cancelled = true
    }
  }, [userPos.lat, userPos.lng, radiusMeters, refreshTick])

  const activeWorkshops = useMemo(() => {
    if (sourceMode === 'backend') return workshops
    return osmWorkshops.length > 0 ? osmWorkshops : workshops
  }, [sourceMode, osmWorkshops, workshops])

  const rankedWorkshops = useMemo(() => {
    const q = query.trim().toLowerCase()
    const radiusKm = radiusMeters / 1000

    const enriched = activeWorkshops
      .filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lng))
      .map((w) => {
        const distanceKm = haversineKm(userPos.lat, userPos.lng, w.lat, w.lng)
        const isMoto =
          w.isMotorcycle ??
          /\b(motor|ahass|yamaha|honda|suzuki|kawasaki|vespa)\b/i.test(
            `${w.name} ${w.specialty ?? ''}`
          )
        return { ...w, distanceKm, isMotorcycle: isMoto }
      })
      .filter((w) => {
        if (sourceMode === 'auto' && osmWorkshops.length > 0 && w.distanceKm > radiusKm * 1.25) {
          return false
        }
        if (motoOnly && !w.isMotorcycle) return false
        if (!q) return true
        return (
          w.name.toLowerCase().includes(q) ||
          w.address.toLowerCase().includes(q) ||
          (w.specialty ?? '').toLowerCase().includes(q)
        )
      })

    // Jika filter motor terlalu ketat dan hasilnya 0 pada sumber OSM, kembalikan semua bengkel terfilter query
    const finalList =
      motoOnly && enriched.length === 0 && activeWorkshops.length > 0
        ? activeWorkshops
            .filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lng))
            .map((w) => ({
              ...w,
              distanceKm: haversineKm(userPos.lat, userPos.lng, w.lat, w.lng),
              isMotorcycle: Boolean(w.isMotorcycle),
            }))
            .filter((w) => {
              if (!q) return true
              return (
                w.name.toLowerCase().includes(q) ||
                w.address.toLowerCase().includes(q) ||
                (w.specialty ?? '').toLowerCase().includes(q)
              )
            })
        : enriched

    return finalList.sort((a, b) => {
      const diff = a.distanceKm - b.distanceKm
      if (Math.abs(diff) > 0.05) return diff
      if (a.isMotorcycle !== b.isMotorcycle) return a.isMotorcycle ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  }, [activeWorkshops, osmWorkshops.length, sourceMode, userPos, query, motoOnly, radiusMeters])

  // Init Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const map = L.map(mapContainerRef.current).setView([userPos.lat, userPos.lng], 14)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    markersLayerRef.current = L.layerGroup().addTo(map)
    mapInstanceRef.current = map

    return () => {
      map.remove()
      mapInstanceRef.current = null
      markersLayerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync markers & focus selected workshop
  useEffect(() => {
    const map = mapInstanceRef.current
    const layer = markersLayerRef.current
    if (!map || !layer) return

    layer.clearLayers()

    const userIcon = L.divIcon({
      className: 'custom-user-pin',
      html: '<div style="width:14px;height:14px;border-radius:9999px;background:#06b6d4;border:3px solid #fff;box-shadow:0 0 10px rgba(6,182,212,0.9)"></div>',
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    })
    L.marker([userPos.lat, userPos.lng], { icon: userIcon })
      .bindPopup('Lokasi kamu')
      .addTo(layer)

    rankedWorkshops.slice(0, 25).forEach((w) => {
      const isSelected = w.id === selectedWorkshopId
      const icon = L.divIcon({
        className: 'custom-workshop-pin',
        html: `<div style="padding:3px 7px;border-radius:9999px;font-size:11px;font-weight:700;color:#fff;background:${
          isSelected ? '#f59e0b' : '#10b981'
        };border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);white-space:nowrap;">${escapeHtml(w.name)}</div>`,
        iconSize: [120, 26],
        iconAnchor: [60, 13],
      })

      const marker = L.marker([w.lat, w.lng], { icon })
        .bindPopup(
          `<strong>${escapeHtml(w.name)}</strong><br/>${escapeHtml(w.address)}<br/>Jarak: ${w.distanceKm.toFixed(1)} km`
        )
        .on('click', () => onSelectRef.current?.(w))

      marker.addTo(layer)
    })

    try {
      const selected = rankedWorkshops.find((w) => w.id === selectedWorkshopId)
      if (selected) {
        map.setView([selected.lat, selected.lng], 15, { animate: true })
      } else if (rankedWorkshops.length > 0) {
        const bounds = L.latLngBounds([
          [userPos.lat, userPos.lng],
          ...rankedWorkshops.slice(0, 5).map((w) => [w.lat, w.lng] as [number, number]),
        ])
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 })
      } else {
        map.setView([userPos.lat, userPos.lng], 14)
      }
    } catch {
      // Abaikan transisi bounds saat container belum siap
    }
  }, [rankedWorkshops, selectedWorkshopId, userPos])

  const usingOsm = sourceMode === 'auto' && osmWorkshops.length > 0

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama bengkel, alamat, atau spesialis..."
          className="flex-1 px-3 py-2 rounded-lg border border-[var(--border)] bg-transparent text-sm"
        />
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMotoOnly((v) => !v)}
            className={`btn text-xs ${motoOnly ? 'btn-primary' : 'btn-secondary'}`}
          >
            {motoOnly ? 'Khusus Motor' : 'Semua Bengkel'}
          </button>
          <button
            type="button"
            onClick={() => setSourceMode((m) => (m === 'auto' ? 'backend' : 'auto'))}
            className="btn btn-secondary text-xs"
          >
            Sumber: {usingOsm ? 'OSM Otomatis' : 'Rekomendasi'}
          </button>
          <button
            type="button"
            onClick={requestUserLocation}
            className="btn btn-secondary text-sm"
          >
            {locStatus === 'locating' ? 'Mencari lokasi...' : 'Gunakan Lokasi Saya'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
        <p>
          {locStatus === 'ready'
            ? `Lokasi aktif: ${userPos.lat.toFixed(4)}, ${userPos.lng.toFixed(4)}`
            : 'Memakai titik acuan Bandung/Cimahi (klik "Gunakan Lokasi Saya" untuk GPS).'}
        </p>
        <p>
          {loadingNearby
            ? `Mencari bengkel radius ${(radiusMeters / 1000).toFixed(0)} km...`
            : `${rankedWorkshops.length} bengkel ditemukan`}
        </p>
      </div>

      {nearbyError && <p className="text-xs text-amber-400">{nearbyError}</p>}

      <div
        ref={mapContainerRef}
        className="w-full h-[340px] rounded-xl overflow-hidden border border-[var(--border)] z-0"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {rankedWorkshops.map((w) => {
          const active = w.id === selectedWorkshopId
          const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${userPos.lat},${userPos.lng}&destination=${w.lat},${w.lng}`

          return (
            <div
              key={w.id}
              onClick={() => onSelectWorkshop?.(w)}
              className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                active
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-[var(--border)] hover:border-cyan-500/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-sm">{w.name}</h4>
                  <p className="text-xs text-[var(--muted-foreground)]">{w.address}</p>
                </div>
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 shrink-0">
                  {w.distanceKm.toFixed(1)} km
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-[var(--muted-foreground)]">
                  {w.specialty ?? 'Servis Umum'}
                  {w.rating ? ` • ★ ${w.rating}` : ''}
                  {w.phone ? ` • ${w.phone}` : ''}
                </span>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-cyan-400 hover:underline font-medium shrink-0"
                >
                  Rute Maps →
                </a>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}