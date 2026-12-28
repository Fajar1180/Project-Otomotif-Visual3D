'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { useRouter } from 'next/navigation';

export default function Navbar() {
  const { user, logout, isAuthenticated } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navLinks = [
    { href: '/', label: 'Dashboard' },
    { href: '/diagnosis', label: 'Diagnosis' },
    { href: '/configurator', label: '3D Config' },
  ];

  return (
    <nav className="nav-glass border-b border-[var(--border)] sticky top-0 z-50 shadow-[0_1px_0_rgba(0,0,0,0.3),0_8px_32px_-12px_rgba(6,182,212,0.08)]">
      <div className="container-app flex items-center justify-between h-16">
        <Link href="/" className="flex items-center gap-3 group" aria-label="Otomotif AI - Beranda">
          {/* Automotive-themed logo with hologram effect */}
          <div className="relative flex items-center justify-center w-9 h-9 rounded-xl overflow-hidden group-hover:scale-105 transition-transform duration-300">
            {/* Background glow */}
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--accent)]/30 via-[var(--accent-dim)]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            {/* Logo SVG */}
            <svg
              className="w-7 h-7 relative z-10"
              viewBox="0 0 32 32"
              role="img"
              aria-label="Logo Otomotif AI"
            >
              <title>Otomotif AI</title>
              <defs>
                <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="50%" stopColor="#0891b2" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
                <linearGradient id="logoGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.4" />
                </linearGradient>
                <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {/* Hologram ring */}
              <circle
                cx="16"
                cy="16"
                r="14.5"
                fill="none"
                stroke="url(#logoGradient)"
                strokeWidth="1.5"
                opacity="0.6"
                className="animate-spin-slow"
              />
              {/* Vehicle silhouette */}
              <path
                fill="url(#logoGradient)"
                filter="url(#glow)"
                d="M4 22 h4 l1.5-7 h10 l1.5 7 h4 l-3-11 h-3 l1.5-5.5 h-3.5 l-2.5 5.5 h-3 l-2.5-5.5 h-3.5 l1.5 5.5 h-3 l-3 11 z"
              />
              {/* Wheels with metallic gradient */}
              <defs>
                <radialGradient id="wheelGradient" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#64748b" />
                  <stop offset="70%" stopColor="#334155" />
                  <stop offset="100%" stopColor="#1e293b" />
                </radialGradient>
              </defs>
              <circle cx="8" cy="22" r="2.5" fill="url(#wheelGradient)" stroke="#06b6d4" strokeWidth="0.5" />
              <circle cx="24" cy="22" r="2.5" fill="url(#wheelGradient)" stroke="#06b6d4" strokeWidth="0.5" />
              {/* AI gear/circuit symbol */}
              <g transform="translate(22, 10)">
                <circle cx="0" cy="0" r="4" fill="none" stroke="url(#logoGradient)" strokeWidth="1.2" />
                <path
                  fill="url(#logoGlow)"
                  filter="url(#glow)"
                  d="M0 -2 l-0.8 0.8 h-1.6 l-0.8 -0.8 l-0.8 0.8 h-1.6 l-0.8 -0.8 l-0.8 0.8 h-1.6 l-0.8 -0.8 l-0.8 0.8 h-0.8 l0.8 2.4 v1.6 l-2.4 0.8 l0.8 2.4 h1.6 l0.8 2.4 v1.6 l2.4 0.8 l-0.8 2.4 h1.6 l0.8 -2.4 v-1.6 l2.4 -0.8 l0.8 -2.4 h1.6 l0.8 -2.4 v-1.6 l0.8 -2.4 h0.8 l-0.8 -0.8 z"
                />
                {/* Circuit nodes */}
                <circle cx="-2" cy="0" r="1" fill="#22d3ee" />
                <circle cx="2" cy="0" r="1" fill="#22d3ee" />
                <path fill="none" stroke="#22d3ee" strokeWidth="1.5" d="M-1 0 L1 0" />
              </g>
            </svg>
          </div>
          <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-[var(--text-primary)] via-[var(--accent)] to-[var(--text-secondary)] bg-clip-text text-transparent">
            Otomotif AI
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`relative px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                pathname === link.href
                  ? 'bg-[var(--accent)]/15 text-[var(--accent)] shadow-[0_0_12px_rgba(6,182,212,0.2)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {link.label}
              {pathname === link.href && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)] animate-pulse" />
              )}
            </Link>
          ))}
        </div>

        {/* Mobile hamburger button */}
        <button
          className="md:hidden p-2 rounded-lg hover:bg-[var(--surface-hover)] transition-colors"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileMenuOpen}
        >
          <svg
            className="w-6 h-6 text-[var(--text-primary)]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            {mobileMenuOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <span className="hidden sm:block text-sm text-[var(--text-muted)] max-w-[180px] truncate">
                {user?.email}
              </span>
              <button
                onClick={handleLogout}
                className="btn btn-ghost text-sm gap-1.5"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:block btn btn-ghost text-sm"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className="btn btn-primary text-sm"
              >
                Daftar
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--border)] py-4 animate-slide-down">
          <div className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  pathname === link.href
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            {!isAuthenticated && (
              <div className="flex flex-col gap-2 pt-2 border-t border-[var(--border)]">
                <Link
                  href="/login"
                  className="btn btn-ghost justify-center"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="btn btn-primary justify-center"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}