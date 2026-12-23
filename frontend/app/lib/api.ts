export const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function apiRequest(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...init.headers },
    ...init,
  });
  return res;
}

export async function apiJson<T = unknown>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await apiRequest(path, init);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `API error ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function getAvailableComponents() {
  return apiJson<{ components: unknown[] }>('/api/components');
}

export async function getAvailableVehicles() {
  return apiJson<{ vehicles: unknown[] }>('/api/vehicles');
}

// Opnavi Workshops
export interface OpnaviWorkshop {
  opnavi_id: string
  name: string
  address: string
  latitude: number
  longitude: number
  distance_km: number
  rating: number | null
  phone: string | null
  types: string[]
  website: string | null
}

export interface WorkshopSearchParams {
  latitude: number
  longitude: number
  radius_km?: number
  keyword?: string
  type?: string
  min_rating?: number
  sort_by?: 'distance' | 'rating'
  limit?: number
}

export async function searchOpnaviWorkshops(params: WorkshopSearchParams) {
  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) searchParams.append(key, String(value))
  })
  return apiJson<OpnaviWorkshop[]>(`/api/v1/workshops/opnavi/nearby?${searchParams.toString()}`)
}

export async function getOpnaviWorkshopDetail(placeId: string) {
  return apiJson<OpnaviWorkshop>(`/api/v1/workshops/opnavi/${placeId}`)
}

export async function getOpnaviRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
) {
  return apiJson<{
    distance_km: number
    duration_min: number
    steps: unknown[]
    polyline: string
  }>(`/api/v1/workshops/opnavi/route?origin_lat=${originLat}&origin_lng=${originLng}&dest_lat=${destLat}&dest_lng=${destLng}`)
}
