"use client"

export function Logo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      role="img"
      aria-label="Otomotif AI"
      className="block"
    >
      <title>Otomotif AI</title>
      {/* Vehicle silhouette - automotive icon */}
      <path fill="#1F2937" d="M2 24 h3 l1-5 h12 l1 5 h3 l-2-8 h-3 l1-4 h-3 l-2-4 h-6 l-2 4 h-3 l1 4 h-3 l-2 8 h-3 z" />
      <circle cx="7" cy="24" r="2" fill="#1F2937" />
      <circle cx="22" cy="24" r="2" fill="#1F2937" />
      {/* gear (AI) */}
      <circle cx="26" cy="6" r="4" fill="none" stroke="#1F2937" strokeWidth="1.5" />
      <path fill="#1F2937" d="M26 2 l-1 1 h-2 l-1 -1 l-1 1 h-2 l-1 -1 l-1 1 h-1 l1 3 v2 l-3 1 l1 3 h2 l1 3 v2 l3 1 l-1 3 h2 l1 -3 v-2 l3 -1 l-1 -3 h2 l1 -3 v-2 l1 -3 h1 l-1 -1 z" />
      {/* AI circuit nodes */}
      <circle cx="24" cy="10" r="1.2" fill="#1F2937" />
      <circle cx="28" cy="10" r="1.2" fill="#1F2937" />
      <path fill="none" stroke="#1F2937" strokeWidth="1.5" d="M25 10 L27 10" />
    </svg>
  )
}