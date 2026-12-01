'use client';

import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="bg-[var(--card)] border-t border-[var(--border)] mt-16">
      <div className="container-app py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <h4 className="text-sm font-semibold text-[var(--foreground)] mb-4">
              Product
            </h4>
            <div className="flex flex-col gap-2">
              <Link
                href="/diagnosis"
                className="text-sm text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors"
              >
                AI Diagnosis
              </Link>
              <Link
                href="/configurator"
                className="text-sm text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors"
              >
                3D Configurator
              </Link>
              <Link
                href="/workshops"
                className="text-sm text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors"
              >
                Workshop Finder
              </Link>
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[var(--foreground)] mb-4">
              Resources
            </h4>
            <div className="flex flex-col gap-2">
              <a
                href="https://github.com/Fajar1180/Project-Otomotif-Visual3D"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors"
              >
                GitHub
              </a>
            </div>
          </div>
          <div className="col-span-2 md:col-span-2">
            <h4 className="text-sm font-semibold text-[var(--foreground)] mb-4">
              About
            </h4>
            <p className="text-sm text-[var(--muted-foreground)] max-w-sm leading-relaxed">
              Otomotif AI membantu kamu merawat mobil dengan diagnosis AI dan
              visualisasi 3D untuk memilih upgrade yang tepat.
            </p>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[var(--border)] flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-[var(--muted-foreground)]">
            &copy; {new Date().getFullYear()} Otomotif AI. All rights
            reserved.
          </p>
          <div className="flex gap-6">
            <a
              href="https://github.com/Fajar1180/Project-Otomotif-Visual3D"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
