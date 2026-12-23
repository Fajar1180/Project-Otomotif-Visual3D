import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  preload: true,
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Otomotif AI - Diagnosis & 3D Konfigurator Kendaraan',
    template: '%s | Otomotif AI',
  },
  description: 'Platform diagnosis AI dan visualisasi 3D untuk personalisasi kendaraan. Deteksi kerusakan, konfigurasi komponen premium, dan temukan bengkel terdekat.',
  keywords: ['otomotif', 'diagnosis', 'AI', '3D konfigurator', 'kendaraan', 'mobil', 'upgrade', 'bengkel'],
  authors: [{ name: 'Otomotif AI Team' }],
  creator: 'Otomotif AI',
  publisher: 'Otomotif AI',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: 'https://otomotif-ai.vercel.app',
    siteName: 'Otomotif AI',
    title: 'Otomotif AI - Diagnosis & 3D Konfigurator Kendaraan',
    description: 'Platform diagnosis AI dan visualisasi 3D untuk personalisasi kendaraan.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Otomotif AI - Platform Otomotif Cerdas',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Otomotif AI',
    description: 'Platform diagnosis AI dan visualisasi 3D untuk personalisasi kendaraan.',
    images: ['/og-image.png'],
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/site.webmanifest',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="flex flex-col min-h-screen font-sans antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}