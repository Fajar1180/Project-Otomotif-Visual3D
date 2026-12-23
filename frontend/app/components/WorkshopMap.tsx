'use client'

import { useState, useEffect, useRef } from 'react'
import { OpnaviWorkshop } from '@/hooks/useOpnaviWorkshops'

interface WorkshopMapProps {
  workshops: OpnaviWorkshop[]
  selectedWorkshop: OpnaviWorkshop | null
  onSelect: (w: OpnaviWorkshop) => void
  userLat: number
  userLng: number
}

export function WorkshopMap({
  workshops,
  selectedWorkshop,
  onSelect,
  userLat,
  userLng,
}: WorkshopMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [mapLoaded, setMapLoaded] = useState(false)

  // Load Opnavi Maps JavaScript API
  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_OPNAVI_JS_API_KEY
    if (!apiKey || apiKey === 'your_opnavi_js_api_key_here') {
      console.warn('Opnavi JS API key not configured. Set NEXT_PUBLIC_OPNAVI_JS_API_KEY in .env.local')
    }
    const script = document.createElement('script')
    script.src = `https://map.opnavi.com/api/js?v=3&key=${apiKey || 'YOUR_OPNAVI_KEY'}`
    script.async = true
    script.onload = () => {
      setMapLoaded(true)
      initMap()
    }
    document.head.appendChild(script)

    return () => {
      document.head.removeChild(script)
    }
  }, [])

  const initMap = () => {
    if (!mapRef.current || !(window as any).opnavi) return

    const { opnavi } = window as any
    const map = new opnavi.Map(mapRef.current, {
      center: new opnavi.LatLng(userLat, userLng),
      zoom: 12,
    })

    // User location marker
    new opnavi.Marker({
      position: new opnavi.LatLng(userLat, userLng),
      map,
      title: 'Lokasi Anda',
      icon: {
        url: 'https://maps.gstatic.com/mapfiles/api-3/images/spotlight-poi.png',
        scaledSize: new opnavi.Size(30, 30),
      },
    })

    // Workshop markers
    workshops.forEach((w) => {
      const marker = new opnavi.Marker({
        position: new opnavi.LatLng(w.latitude, w.longitude),
        map,
        title: w.name,
        data: w,
      })

      marker.addListener('click', () => onSelect(w))

      // Highlight selected workshop
      if (selectedWorkshop && selectedWorkshop.opnavi_id === w.opnavi_id) {
        marker.setAnimation(opnavi.Animation.BOUNCE)
        map.setCenter(marker.getPosition())
        map.setZoom(15)
      }
    })
  }

  return (
    <div
      ref={mapRef}
      className="w-full h-[500px] rounded-lg border border-[var(--border)] bg-[var(--muted)]"
      role="application"
      aria-label="Peta bengkel terdekat"
    >
      {!mapLoaded && (
        <div className="flex items-center justify-center h-full text-[var(--muted-foreground)]">
          Memuat peta Opnavi Maps...
        </div>
      )}
      {!mapLoaded && workshops.length > 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--background)]/80">
          <div className="p-4 bg-[var(--surface)] rounded-lg shadow-lg border border-[var(--border)] max-w-md">
            <p className="text-sm text-[var(--muted-foreground)]">
              Peta sedang dimuat. Klik bengkel di daftar untuk melihat lokasinya.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}