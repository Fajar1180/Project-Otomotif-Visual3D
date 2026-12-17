'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/app/store/auth';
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
    <nav className="nav-glass border-b border-[var(--border)] sticky top-0 z-50 shadow-[0_1px_0_rgba(0,0,0,0.03),0_8px_24px_-12px_rgba(15,23,42,0.12)]">
      <div className="container-app flex items-center justify-between h-16">
        <Link href="/" className="flex items-center gap-2">
          <svg
            className="w-8 h-8"
            viewBox="0 0 32 32"
            role="img"
            aria-label="Logo Otomotif AI"
          >
            <title>Otomotif AI</title>
            {/* vehicle silhouette */}
            <path
              fill="#10B981"
              d="M2 24 h3 l1-5 h12 l1 5 h3 l-2-8 h-3 l1-4 h-3 l-2-4 h-6 l-2 4 h-3 l1 4 h-3 l-2 8 h-3 z"
            />
            <circle cx="7" cy="24" r="2" fill="#10B981" />
            <circle cx="22" cy="24" r="2" fill="#10B981" />
            {/* gear (AI) */}
            <circle cx="26" cy="6" r="4" fill="none" stroke="#10B981" strokeWidth="1.5" />
            <path
              fill="#10B981"
              d="M26 2 l-1 1 h-2 l-1 -1 l-1 1 h-2 l-1 -1 l-1 1 h-2 l-1 -1 l-1 1 h-1 l1 3 v2 l-3 1 l1 3 h2 l1 3 v2 l3 1 l-1 3 h2 l1 -3 v-2 l3 -1 l-1 -3 h2 l1 -3 v-2 l1 -3 h1 l-1 -1 z"
            />
            {/* AI circuit nodes */}
            <circle cx="24" cy="10" r="1.2" fill="#10B981" />
            <circle cx="28" cy="10" r="1.2" fill="#10B981" />
            <path fill="none" stroke="#10B981" strokeWidth="1.5" d="M25 10 L27 10" />
          </svg>
          <span className="font-bold text-lg">Otomotif AI</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors ${
                pathname === link.href
                  ? 'text-[var(--accent)]'
                  : 'hover:text-[var(--accent)]'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Mobile hamburger button */}
        <button
          className="md:hidden p-2 rounded-lg hover:bg-[var(--accent)]/10"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileMenuOpen}
        >
          <svg
            className="w-6 h-6"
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
              <span className="text-sm text-[var(--muted-foreground)]">
                {user?.email}
              </span>
              <button
                onClick={handleLogout}
                className="text-sm font-medium text-red-600 hover:underline"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium hover:text-[var(--accent)]"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className="text-sm bg-[var(--accent)] text-white px-3 py-1 rounded hover:opacity-90"
              >
                Daftar
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--border)] py-4">
          <div className="flex flex-col gap-4">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium px-2 py-2 rounded ${
                  pathname === link.href
                    ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                    : 'hover:bg-[var(--accent)]/10'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
