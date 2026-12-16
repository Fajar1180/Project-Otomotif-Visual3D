"use client"

import { useState } from "react"
import { apiJson } from "../lib/api"

export interface PurchaseLinkResult {
  spare_part_id?: string
  part_name?: string
  keyword: string
  search_url: string
  platform: string
  price_min?: number | null
  price_max?: number | null
  availability: string
}

interface PurchaseLinkSearchProps {
  defaultKeywords?: string[]
  defaultPlatform?: "google" | "bing" | "duckduckgo"
}

export function PurchaseLinkSearch({
  defaultKeywords,
  defaultPlatform = "google",
}: PurchaseLinkSearchProps) {
  const [query, setQuery] = useState(defaultKeywords?.join(", ") || "")
  const [platform, setPlatform] = useState(defaultPlatform)
  const [results, setResults] = useState<PurchaseLinkResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const PLATFORMS: { value: "google" | "bing" | "duckduckgo"; label: string }[] = [
    { value: "google", label: "Google" },
    { value: "bing", label: "Bing" },
    { value: "duckduckgo", label: "DuckDuckGo" },
  ]

  const search = async () => {
    const trimmed = query.trim()
    if (!trimmed) return
    setLoading(true)
    setError(null)
    try {
      const data: PurchaseLinkResult[] = await apiJson("/api/v1/parts/purchase-links", {
        method: "POST",
        body: JSON.stringify({
          keywords: trimmed.split(",").map((k) => k.trim()).filter(Boolean),
          platform,
        }),
      })
      setResults(data)
    } catch (e: any) {
      setError(e.message || "Gagal mengambil link pembelian")
    } finally {
      setLoading(false)
    }
  }

  const handleClick = (keyword: string, url: string) => {
    fetch(`${typeof window !== "undefined" ? "" : ""}/api/v1/parts/purchase-links/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword, platform }),
    }).catch(() => {
      // analitik best-effort, jangan ganggu alur pengguna
    })
    // buka link pencarian di tab baru
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer")
    }
  }

  return (
    <section className="card rounded-xl border p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <h2 className="font-bold text-lg">Link Pembelian Suku Cadang</h2>
        <p className="text-sm text-[var(--muted-foreground)]">
          Cari suku cadang berdasarkan kata kunci (nama sparepart, model kendaraan,
          brand) via platform gratis. Estimasi harga & ketersediaan dari data DB.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2">
          <input
            type="text"
            placeholder="Contoh: oli mesin Toyota Avanza"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input w-full"
          />
        </div>
        <div>
          <select
            value={platform}
            onChange={(e) =>
              setPlatform(e.target.value as "google" | "bing" | "duckduckgo")
            }
            className="select w-full"
          >
            {PLATFORMS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={search}
          disabled={loading}
          className="btn w-full"
        >
          {loading ? "Mencari..." : "Cari Link"}
        </button>
      </div>
      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-red-800 text-sm">
          {error}
        </div>
      )}
      <div>
        <h3 className="font-medium mb-2">Hasil Pencarian</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {results.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              Masukkan kata kunci lalu klik Cari Link untuk melihat hasil pencarian.
            </p>
          ) : (
            results.map((r, i) => (
              <article
                key={i}
                className="rounded-lg border p-3 bg-[var(--card)] hover:shadow-sm transition-shadow"
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="text-sm font-semibold">{r.part_name ?? r.keyword}</span>
                  <span className="text-xs font-medium bg-[var(--muted)] rounded-full px-2 py-0.5">
                    {r.platform}
                  </span>
                </div>
                <div className="mb-2">
                  <label className="text-xs text-[var(--muted-foreground)] block mb-1">
                    Kata kunci
                  </label>
                  <code className="text-sm">{r.keyword}</code>
                </div>
                <div className="mb-3">
                  <label className="text-xs text-[var(--muted-foreground)] block mb-1">
                    Estimasi harga (DB)
                  </label>
                  <p className="text-sm font-medium">
                    {r.price_min != null && r.price_max != null
                      ? `Rp ${r.price_min.toLocaleString("id-ID")} - Rp ${r.price_max.toLocaleString("id-ID")}`
                      : "Tidak ada estimasi dari data DB"}
                  </p>
                </div>
                <p className="text-[var(--muted-foreground)] text-xs mb-3">
                  {r.availability}
                </p>
                <button
                  onClick={() => handleClick(r.keyword, r.search_url)}
                  className="btn-sm w-full text-left"
                >
                  Buka pencarian {r.platform} →
                </button>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
