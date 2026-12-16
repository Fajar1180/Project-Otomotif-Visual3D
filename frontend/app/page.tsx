'use client'

import { PurchaseLinkSearch } from '@/app/components/PurchaseLinkSearch'
import dynamic from 'next/dynamic'

const ThreeProductCarousel = dynamic(() => import('@/app/components/ThreeProductCarousel').then(mod => mod.ThreeProductCarousel), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse bg-[var(--muted)] rounded-lg" />
})

export default function Dashboard() {

  return (
    <div className="space-y-8">
      <div className="hero-gradient rounded-xl p-8 text-white relative">
        <div className="relative z-10">
          <span className="inline-block text-xs font-medium bg-white/10 backdrop-blur-sm px-3 py-1 rounded-full mb-4 tracking-wide uppercase">Dashboard</span>
          <h1 className="text-4xl font-bold mb-2">Selamat Datang di Otomotif AI</h1>
          <p className="text-white/70">
            Diagnosis kendaraan bertenaga AI, kustomisasi 3D, dan pencarian bengkel
          </p>
        </div>
      </div>

      <ShopeeSearchPage />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card-hover">
          <div className="w-12 h-12 bg-blue-50 rounded-lg mb-4 flex items-center justify-center badge-glow">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h3 className="font-bold mb-2">Diagnosis AI</h3>
          <p className="text-sm text-[var(--muted-foreground)] mb-4">
            Dapatkan diagnosis instan bertenaga AI untuk masalah kendaraan Anda
          </p>
          <a
            href="/diagnosis"
            className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:gap-2 transition-all"
          >
            Mulai Diagnosis <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="card-hover">
          <div className="w-12 h-12 bg-green-50 rounded-lg mb-4 flex items-center justify-center badge-glow">
            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5v9l9 5.25L21 16.5v-9z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.27 6.96L12 12.81l8.73-5.85M12 18v-5.19" />
            </svg>
          </div>
          <h3 className="font-bold mb-2">Konfigurator 3D Kendaraan</h3>
          <p className="text-sm text-[var(--muted-foreground)] mb-4">
            Visualisasikan dan kustomisasikan kendaraan Anda dalam 3D
          </p>
          <a
            href="/configurator"
            className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:gap-2 transition-all"
          >
            Konfigurasi Sekarang <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="card-hover">
          <div className="w-12 h-12 bg-purple-50 rounded-lg mb-4 flex items-center justify-center badge-glow">
            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h3 className="font-bold mb-2">Temukan Bengkel</h3>
          <p className="text-sm text-[var(--muted-foreground)] mb-4">
            Temukan bengkel dan layanan perbaikan terpercaya
          </p>
          <a
            href="/workshops"
            className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:gap-2 transition-all"
          >
            Cari Bengkel <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>

      <div className="section-divider" />

      <ThreeProductCarousel />

      <div className="card bg-gradient-to-r from-blue-50 to-green-50 border-0">
        <h3 className="font-bold mb-4">Aktivitas Terbaru</h3>
        <div className="space-y-2 text-sm text-[var(--muted-foreground)]">
          <p>• Belum ada aktivitas terbaru</p>
          <p>• Mulai diagnosis pertama Anda untuk memulai</p>
        </div>
      </div>
    </div>
  )
}