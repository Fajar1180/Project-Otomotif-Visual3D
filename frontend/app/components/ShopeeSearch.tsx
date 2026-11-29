"use client"

import { useState } from "react"
import { apiRequest } from "../lib/api"

export interface ShopeeProduct {
  id: string
  name: string
  price: string
  image: string
  affiliate_link: string
}

export interface ShopeeSearchFormProps {
  onResults: (products: ShopeeProduct[]) => void
}

const MAX_QUERY_LENGTH = 100

export const useShopeeSearch = (onResults?: (products: ShopeeProduct[]) => void) => {
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(10)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const search = async () => {
    const trimmedQuery = query.trim()

    if (!trimmedQuery) return
    if (trimmedQuery.length > MAX_QUERY_LENGTH) {
      setError(`Query terlalu panjang (maksimal ${MAX_QUERY_LENGTH} karakter)`)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const res = await apiRequest("/shopee/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${typeof window !== "undefined" ? (() => { try { const s = localStorage.getItem("auth-storage"); return s ? JSON.parse(s).tokens?.access_token : null; } catch { return null; } })() : ""}`,
        },
        body: JSON.stringify({ query: trimmedQuery, limit }),
      })

      if (res.status === 401) {
        setError("Token tidak valid atau expired")
        return
      }

      if (!res.ok) {
        // ponytail: tampilkan detail backend (mis. 422 validasi) sebagai pesan UI; upgrade: retry/backoff
        let msg = `Gagal mengambil data Shopee (HTTP ${res.status})`
        try {
          const j = await res.json()
          if (j?.detail) {
            msg = Array.isArray(j.detail)
              ? j.detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ')
              : String(j.detail)
          }
        } catch {
          /* bukan JSON — pakai pesan default */
        }
        throw new Error(msg)
      }

      const data = await res.json()
      setError(null)
      onResults?.(data.items || [])
    } catch (e: any) {
      setError(e.message || "Terjadi kesalahan")
    } finally {
      setLoading(false)
    }
  }

  return {
    query,
    setQuery,
    limit,
    setLimit,
    loading,
    error,
    search,
  }
}
