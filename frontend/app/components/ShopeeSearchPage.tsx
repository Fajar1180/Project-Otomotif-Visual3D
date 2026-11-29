"use client";

import { useState } from "react";
import { useShopeeSearch, ShopeeProduct } from "./ShopeeSearch";

export const ShopeeSearchPage = () => {
  const { query, setQuery, limit, setLimit, loading, error, search } = useShopeeSearch((items) => setResults(items));
  const [results, setResults] = useState<ShopeeProduct[]>([]);

  return (
    <div>
      {/* ponytail: wrapper min-h-screen/bg-gray-50 dihapus — komponen tertanam di home, bukan halaman penuh */}
      <h2 className="text-2xl font-bold mb-6">Cari Produk Shopee</h2>

      <div className="bg-white p-6 rounded-lg shadow mb-8">
        <form
          onSubmit={e => {
            e.preventDefault();
            search();
          }}
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="shopee-query" className="block text-sm font-medium mb-2">Kata kunci</label>
              <input
                id="shopee-query"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Masukkan produk yang dicari..."
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label htmlFor="shopee-limit" className="block text-sm font-medium mb-2">Batas hasil</label>
              <select
                id="shopee-limit"
                value={limit}
                onChange={e => setLimit(Number(e.target.value))}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={20}>20</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 bg-[var(--accent)] text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors disabled:opacity-50"
          >
            {loading ? "Sedang mencari..." : "Cari Produk"}
          </button>
        </form>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-100 rounded-lg text-red-800">
          {error}
        </div>
      )}

      {results.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-bold mb-4">Hasil pencarian</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map((product) => (
              <div key={product.id} className="bg-white p-4 rounded-lg shadow border">
                <h3 className="font-bold">{product.name}</h3>
                <p className="text-[var(--muted-foreground)]">{product.price}</p>
                <a
                  href={product.affiliate_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] font-medium hover:underline text-sm"
                >
                  Buka di Shopee →
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-sm text-gray-600 mt-8">
        Masukkan kata kunci produk untuk mencari di Shopee affiliate.
      </p>
    </div>
  );
};