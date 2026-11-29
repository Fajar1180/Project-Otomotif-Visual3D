import type { Metadata } from 'next'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import './globals.css'

export const metadata: Metadata = {
  title: 'Otomotif AI — Diagnosis Kendaraan, Konfigurator 3D & Pencari Bengkel',
  description:
    'Platform AI untuk diagnosis kendaraan, konfigurator 3D, dan pencarian bengkel. Temukan solusi masalah mobil Anda dan rancang kendaraan impian.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="id">
      <body className="flex flex-col min-h-screen">
        <Navbar />
        <main className="flex-1 container-app py-8">{children}</main>
        <Footer />
      </body>
    </html>
  )
}
