'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import dynamicComp from 'next/dynamic';
import 'leaflet/dist/leaflet.css';

const MapContainer = dynamicComp(() => import('react-leaflet').then((mod) => mod.MapContainer), { ssr: false });
const TileLayer = dynamicComp(() => import('react-leaflet').then((mod) => mod.TileLayer), { ssr: false });
const Marker = dynamicComp(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false });
const Popup = dynamicComp(() => import('react-leaflet').then((mod) => mod.Popup), { ssr: false });

interface Workshop {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
  rating: number;
}

const FALLBACK_COORDS: [number, number] = [-6.2000, 106.8167]; // Jakarta

export default function WorkshopsPage() {
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedWorkshop, setSelectedWorkshop] = useState<Workshop | null>(null);
  const [icons, setIcons] = useState<{ userIcon: any; workshopIcon: any } | null>(null);

  useEffect(() => {
    import('leaflet').then((L) => {
      const userIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="background-color: #3b82f6; width: 18px; height: 18px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 15px rgba(59, 130, 246, 0.8);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });

      const workshopIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="background-color: #ef4444; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 8px rgba(239, 68, 68, 0.5);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });

      setIcons({ userIcon, workshopIcon });
    });
  }, []);

  const fetchWorkshops = useCallback(async (lat: number, lon: number) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/workshops/nearby?latitude=${lat}&longitude=${lon}&radius=25`);
      if (!res.ok) throw new Error('Gagal memuat data bengkel');
      const data = await res.json();
      setWorkshops(data.data || data.workshops || data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          setUserCoords(coords);
          fetchWorkshops(coords[0], coords[1]);
        },
        () => {
          setUserCoords(FALLBACK_COORDS);
          fetchWorkshops(FALLBACK_COORDS[0], FALLBACK_COORDS[1]);
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      setUserCoords(FALLBACK_COORDS);
      fetchWorkshops(FALLBACK_COORDS[0], FALLBACK_COORDS[1]);
    }
  }, [fetchWorkshops]);

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] w-full relative bg-slate-950 text-white overflow-hidden">
      {/* Header Panel (Gmaps Style) */}
      <div className="absolute top-6 left-6 z-[1000] flex flex-col gap-3">
        <div className="bg-slate-900/90 backdrop-blur-xl p-5 rounded-2xl border border-slate-700/50 shadow-2xl w-80">
          <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse shadow-[0_0_10px_#3b82f6]"></span>
            Bengkel Yamaha
          </h1>
          <p className="text-sm text-slate-400 mt-1">Titik servis resmi Yamaha Indonesia.</p>
          
          <div className="mt-4 flex flex-col gap-2">
            {loading ? (
              <div className="flex items-center gap-2 text-blue-400 text-sm animate-pulse font-medium">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Melacak lokasi...
              </div>
            ) : workshops.length > 0 ? (
              <div className="text-xs font-semibold text-emerald-400 bg-emerald-400/10 py-1 px-3 rounded-full inline-block">
                {workshops.length} Bengkel Ditemukan
              </div>
            ) : (
              <div className="text-xs text-slate-500 italic">Mencari bengkel terdekat...</div>
            )}
          </div>
        </div>

        {/* Selected Workshop Mini Info */}
        {selectedWorkshop && (
          <div className="bg-slate-900/95 backdrop-blur-xl p-5 rounded-2xl border border-blue-500/30 shadow-2xl w-80 animate-in fade-in slide-in-from-left-4 duration-300">
            <h2 className="text-lg font-bold text-white mb-1">{selectedWorkshop.name}</h2>
            <p className="text-xs text-slate-400 mb-3 leading-relaxed">{selectedWorkshop.address}</p>
            <div className="flex items-center gap-3 mb-4">
              <span className="text-xs font-bold bg-yellow-500/20 text-yellow-500 px-2 py-0.5 rounded">⭐ {selectedWorkshop.rating}</span>
              <span className="text-xs text-slate-500">•</span>
              <span className="text-xs text-green-400 font-medium">Buka (08:00 - 17:00)</span>
            </div>
            <div className="flex gap-2">
              <a 
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedWorkshop.latitude},${selectedWorkshop.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-center py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-blue-600/30"
              >
                Rute
              </a>
              <button 
                onClick={() => setSelectedWorkshop(null)}
                className="bg-slate-800 hover:bg-slate-700 px-3 rounded-xl transition-colors"
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Map Container */}
      <div className="flex-1 w-full h-full z-0 cursor-crosshair">
        {userCoords && icons && (
          <MapContainer 
            center={userCoords} 
            zoom={14} 
            zoomControl={false}
            scrollWheelZoom={true}
            style={{ height: '100%', width: '100%', background: '#0f172a' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            />
            
            {/* User Location Marker */}
            <Marker position={userCoords} icon={icons.userIcon}>
              <Popup>
                <div className="p-1 font-bold text-blue-600 text-center">Lokasi Anda Sekarang</div>
              </Popup>
            </Marker>

            {/* Workshop Markers */}
            {workshops.map((ws) => (
              <Marker 
                key={ws.id} 
                position={[ws.latitude, ws.longitude]} 
                icon={icons.workshopIcon}
                eventHandlers={{
                  click: () => setSelectedWorkshop(ws),
                }}
              >
                <Popup>
                  <div className="p-1 text-slate-900 text-center">
                    <div className="font-bold text-red-600 mb-1">{ws.name}</div>
                    <div className="text-[10px] text-slate-500">Klik untuk detail di panel samping</div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>

      <style jsx global>{`
        .leaflet-container {
          background: #0f172a !important;
          outline: none;
        }
        .leaflet-popup-content-wrapper, .leaflet-popup-tip {
          background: #ffffff !important;
          color: #0f172a !important;
          border-radius: 12px !important;
          padding: 4px !important;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.4) !important;
        }
        .leaflet-popup-content {
          margin: 12px !important;
        }
        .leaflet-control-attribution {
          background: rgba(15, 23, 42, 0.8) !important;
          color: #475569 !important;
          backdrop-blur-md;
        }
      `}</style>
    </div>
  );
}
