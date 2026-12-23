'use client'

import { useEffect, useState } from 'react'
import { searchOpnaviWorkshops, getOpnaviRoute, type OpnaviWorkshop, type WorkshopSearchParams } from '@/lib/api'

export type { OpnaviWorkshop, WorkshopSearchParams }

interface UseOpnaviWorkshopsOptions {
  latitude?: number
  longitude?: number
  radius_km?: number
  keyword?: string
  min_rating?: number
}

export function useOpnaviWorkshops(options: UseOpnaviWorkshopsOptions = {}) {
  const [workshops, setWorkshops] = useState<OpnaviWorkshop[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    if (!options.latitude || !options.longitude) {
      setError('Lokasi tidak tersedia. Izinkan akses lokasi untuk mencari bengkel terdekat.')
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)

      const params: WorkshopSearchParams = {
        latitude: options.latitude,
        longitude: options.longitude,
        radius_km: options.radius_km || 25,
      }

      if (options.keyword) params.keyword = options.keyword
      if (options.min_rating) params.min_rating = options.min_rating

      const data = await searchOpnaviWorkshops(params)
      setWorkshops(data || [])
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [options.latitude, options.longitude, options.radius_km, options.keyword, options.min_rating])

  return { workshops, loading, error, refetch: load }
}


export function useOpnaviRoute(
  originLat: number | null,
  originLng: number | null,
  destLat: number | null,
  destLng: number | null
) {
  const [route, setRoute] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    if (!originLat || !originLng || !destLat || !destLng) return

    try {
      setLoading(true)
      setError(null)

      const data = await getOpnaviRoute(originLat, originLng, destLat, destLng)
      setRoute(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [originLat, originLng, destLat, destLng])

  return { route, loading, error, refetch: load }
}