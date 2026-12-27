'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

interface Workshop {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  specialties?: string[];
  rating?: number;
  distance_km?: number;
  opnavi_map_url?: string;
  opnavi_static_url?: string;
  latitude?: number;
  longitude?: number;
}

export default function WorkshopsPage() {
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);

  // Koordinaat fallback Jakarta (centre city) jika geolocation tidak tersedia
  const FALLBACK_COORDS: { lat: number; lng: number } = { lat: -6.2000, lng: 106.8167 };

  useEffect(() => {
    const load = async () => {
      try {
        const params = new URLSearchParams();
        if (userCoords) {
          params.set('lat', String(userCoords.lat));
          params.set('lng', String(userCoords.lng));
        } else {
          // Gunakan fallback Jakarta jika geolocation tidak tersedia
          params.set('lat', String(FALLBACK_COORDS.lat));
          params.set('lng', String(FALLBACK_COORDS.lng));
        }
        const res = await apiRequest(`/api/v1/workshops/nearby?${params.toString()}`);
        if (!res.ok) throw new Error('Gagal memuat bengkel');
        const data = await res.json();
        setWorkshops(data.data || data.workshops || []);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [userCoords]);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocError('Geolocation tidak didukung oleh browser ini');
      setLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocError(null);
      },
      (err) => {
        let msg = 'Gagal mengambil lokasi Anda';
        if (err.code === 1) msg = 'Akses lokasi ditolak. Silakan izinkan izin lokasi.';
        if (err.code === 2) msg = 'Lokasi tidak tersedia.';
        if (err.code === 3) msg = 'Waktu habis saat mencari lokasi.';
        setLocError(msg);
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Bengkel Terdekat</h1>
        <p className="text-[var(--muted-foreground)]">
          Temukan bengkel resmi terdekat untuk motor Yamaha Anda
        </p>
      </div>

      {locError && !userCoords && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800 text-sm flex items-start gap-3">
          <span role="img">⚠️</span>
          <div>
            <p className="font-semibold">{locError}</p>
            <p className="text-xs mt-1">
              Silakan izinkan akses lokasi untuk melihat bengkel terdekat secara real-time.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 text-sm">
          {error}
        </div>
      )}

      {loading && !error && !locError ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="border border-[var(--border)] rounded-lg p-4 bg-white animate-pulse space-y-3">
              <div className="h-4 w-2/3 rounded bg-[var(--muted)]" />
              <div className="h-3 w-full rounded bg-[var(--muted)]" />
              <div className="h-3 w-1/2 rounded bg-[var(--muted)]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workshops.length === 0 ? (
            <p className="col-span-full text-[var(--muted-foreground)]">
              Tidak ada bengkel tersedia di sekitar lokasi Anda.
            </p>
          ) : (
            workshops.map((w) => (
              <div key={w.id} className="border border-[var(--border)] rounded-lg p-4 bg-white flex flex-col h-full">
                <div className="flex-1">
                  <h3 className="font-bold text-lg">{w.name}</h3>
                  <p className="text-sm text-[var(--muted-foreground)] mt-1">
                    {w.address || '-'}
                  </p>
                  {w.distance_km != null && (
                    <p className="text-xs font-medium text-emerald-600 mt-1">
                      {w.distance_km.toFixed(1)} km dari lokasi Anda
                    </p>
                  )}
                  {w.phone && <p className="text-sm mt-2">{w.phone}</p>}
                  {w.rating != null && (
                    <p className="text-xs font-medium text-amber-600 mt-1">
                      ⭐ {w.rating}
                    </p>
                  )}
                  {w.specialties && w.specialties.length > 0 && (
                    <p className="text-xs text-[var(--muted-foreground)] mt-1">
                      {w.specialties.join(', ')}
                    </p>
                  )}
                </div>
                {w.opnavi_static_url && (
                  <div className="mt-3 h-32 w-full rounded-lg overflow-hidden border border-[var(--border)]">
                    <a
                      href={w.opnavi_map_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full h-full"
                    >
                      <img
                        src={w.opnavi_static_url}
                        alt={`Peta lokasi ${w.name}`}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                    </a>
                    <p className="text-[10px] text-[var(--muted-foreground)] text-center mt-1">
                      Klik untuk buka di Opnavi Maps
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
