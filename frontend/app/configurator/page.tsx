'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { useConfiguratorStore, motorImage } from '@/store';
import Vehicle3DViewer from '@/components/Vehicle3DViewer';

interface ComponentOption {
  id: string;
  name: string;
  category: string;
  description?: string;
  price: number;
  inStock: boolean;
  thumbnail?: string;
}

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

export default function ConfiguratorPage() {
  const {
    selectedVehicle,
    setSelectedVehicle,
    selectedComponents,
    addComponent,
    removeComponent,
    clearComponents,
    getTotalPrice,
    loading,
    error,
    setError,
    fetchVehicles,
    fetchComponents,
    vehicles: storeVehicles,
    components: storeComponents,
  } = useConfiguratorStore();

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPanel, setShowPanel] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isApplying, setIsApplying] = useState(false);
  const [lastApplied, setLastApplied] = useState<Date | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);

  // Muat katalog Yamaha + spare part sekali saat halaman dibuka
  useEffect(() => {
    fetchVehicles();
    fetchComponents();
  }, [fetchVehicles, fetchComponents]);

  // Transform store vehicles to ComponentOption format
  const vehicles = useMemo(() => 
    storeVehicles.map(v => ({ id: v.id, name: v.name, model: v.model })),
    [storeVehicles]
  );

  // Transform store components to ComponentOption format
  const components = useMemo(() => 
    storeComponents.map(c => ({
      id: c.id,
      name: c.name,
      category: c.category,
      description: c.description,
      price: c.price,
      inStock: c.inStock,
      thumbnail: c.thumbnail,
    })),
    [storeComponents]
  );

  const categories = useMemo(() => {
    const cats = [...new Set(components.map((c) => c.category))];
    return ['all', ...cats];
  }, [components]);

  const filteredComponents = useMemo(() => {
    return components.filter((comp) => {
      const matchesCategory = categoryFilter === 'all' || comp.category === categoryFilter;
      const matchesSearch = comp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        comp.description?.toLowerCase().includes(searchQuery.toLowerCase());
      const notSelected = !selectedComponents.some((sc) => sc.id === comp.id);
      return matchesCategory && matchesSearch && notSelected && comp.inStock;
    });
  }, [components, categoryFilter, searchQuery, selectedComponents]);

  const showToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const handleApplyConfig = useCallback(async () => {
    if (selectedComponents.length === 0) {
      showToast('warning', 'Pilih minimal satu komponen sebelum menerapkan konfigurasi');
      return;
    }

    setIsApplying(true);
    try {
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setLastApplied(new Date());
      showToast('success', `Konfigurasi berhasil diterapkan! Total: ${getTotalPrice().toLocaleString('id-ID')} IDR`);
    } catch (err) {
      showToast('error', 'Gagal menerapkan konfigurasi. Silakan coba lagi.');
    } finally {
      setIsApplying(false);
    }
  }, [selectedComponents, getTotalPrice, showToast]);

  const handleAddComponent = (component: ComponentOption) => {
    addComponent(component);
    showToast('success', `"${component.name}" ditambahkan ke konfigurasi`);
    setSelectedComponentId(component.id);
  };

  const handleRemoveComponent = (componentId: string) => {
    const comp = selectedComponents.find((c) => c.id === componentId);
    removeComponent(componentId);
    if (comp) {
      showToast('info', `"${comp.name}" dihapus dari konfigurasi`);
    }
  };

  const handleClearAll = () => {
    if (selectedComponents.length === 0) return;
    clearComponents();
    showToast('info', 'Semua komponen dihapus');
  };

  const handleVehicleChange = (vehicleId: string) => {
    const vehicle = storeVehicles.find(v => v.id === vehicleId) || null;
    setSelectedVehicle(vehicle);
    clearComponents();
    showToast('info', 'Motor diganti, konfigurasi direset');
  };

  // Tooltip content for complex features
  const tooltips = {
    applyConfig: 'Menerapkan semua komponen terpilih ke model 3D dan menyimpan konfigurasi ke server. Operasi ini mungkin memerlukan beberapa detik.',
    clearAll: 'Menghapus semua komponen yang dipilih dan mengembalikan ke kondisi default.',
    vehicleSelect: 'Memilih model motor dasar. Mengganti motor akan mereset semua komponen yang dipilih.',
    componentPanel: 'Panel komponen yang bisa discroll. Gunakan filter kategori dan pencarian untuk menemukan komponen.',
    totalPrice: 'Total harga estimasi dari semua komponen yang dipilih. Harga tidak termasuk biaya pemasangan.',
    lastApplied: 'Waktu terakhir konfigurasi berhasil diterapkan ke server.',
    searchComponents: 'Cari komponen berdasarkan nama atau deskripsi.',
    categoryFilter: 'Filter komponen berdasarkan kategori (Body, Engine, Interior, dll).',
  };

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <main className="responsive-container py-6 lg:py-8">
        {/* Header Section */}
        <section className="mb-6 lg:mb-8 animate-fade-in" aria-labelledby="configurator-title">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 id="configurator-title" className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-[var(--text-primary)] via-[var(--accent)] to-[var(--text-secondary)] bg-clip-text text-transparent">
                3D Konfigurator Motor
              </h1>
              <p className="mt-1 text-[var(--text-secondary)] text-sm sm:text-base">
                Personalisasi motor Anda dengan komponen premium secara real-time
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="btn btn-secondary text-sm gap-1.5"
                onClick={() => setShowPanel(!showPanel)}
                aria-expanded={showPanel}
                aria-controls="component-panel"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                {showPanel ? 'Sembunyikan Panel' : 'Tampilkan Panel'}
              </button>
              {selectedComponents.length > 0 && (
                <button
                  className="btn btn-secondary text-sm gap-1.5"
                  onClick={handleClearAll}
                  disabled={loading}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Hapus Semua
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Error/Loading State Banner */}
        {(error || loading) && (
          <div className="mb-6 animate-slide-down" role="alert" aria-live="polite">
            {loading && (
              <div className="info-message flex items-center gap-2">
                <div className="spinner spinner-sm flex-shrink-0" aria-hidden="true" />
                <span>Memuat data motor dan komponen...</span>
              </div>
            )}
            {error && (
              <div className="error-message flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm">{error}</span>
                </div>
                <button
                  onClick={() => {
                    setError(null);
                    fetchVehicles();
                    fetchComponents();
                  }}
                  className="btn btn-ghost text-xs px-2 py-1 flex-shrink-0"
                >
                  Coba Lagi
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-12 gap-4 lg:gap-6">
          {/* 3D Canvas Section - Minimum 60vh */}
          <section
            className="lg:col-span-7 lg:col-start-1 order-1 lg:order-1 animate-fade-in"
            aria-labelledby="canvas-title"
          >
            <div className="relative">
              <h2 id="canvas-title" className="sr-only">Tampilan 3D Motor</h2>
              <div className="canvas-3d glass-panel hologram-glow relative">
                <Vehicle3DViewer
                  vehicleModel={selectedVehicle?.model}
                  components={selectedComponents}
                  className="w-full h-full min-h-[60vh]"
                />
                {/* Canvas overlay indicators */}
                {selectedComponents.length > 0 && (
                  <div className="absolute top-4 right-4 flex flex-col gap-2">
                    <div className="badge badge-primary backdrop-blur-sm bg-[var(--card)]/80">
                      {selectedComponents.length} Komponen Aktif
                    </div>
                    {lastApplied && (
                      <div className="badge badge-info backdrop-blur-sm bg-[var(--card)]/80 text-xs">
                        Diperbarui: {lastApplied.toLocaleTimeString('id-ID')}
                      </div>
                    )}
                  </div>
                )}
                {loading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[var(--background)]/70 backdrop-blur-sm z-10">
                    <div className="text-center">
                      <div className="spinner spinner-lg mx-auto mb-3" aria-hidden="true" />
                      <p className="text-[var(--text-secondary)]">Memuat model 3D...</p>
                    </div>
                  </div>
                )}
              </div>
              {/* Canvas legend */}
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[var(--accent)]" aria-hidden="true"></span>
                  Komponen dipilih
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[var(--accent-emerald)]" aria-hidden="true"></span>
                  Teraplikasi
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[var(--accent-rose)]" aria-hidden="true"></span>
                  Error
                </span>
              </div>
            </div>
          </section>

          {/* Component Panel - Scrollable */}
          <aside
            id="component-panel"
            className="lg:col-span-5 lg:col-start-8 order-2 lg:order-2 animate-slide-up"
            aria-labelledby="panel-title"
          >
            <div className="glass-panel sticky top-24 lg:top-28 max-h-[calc(100vh-140px)] overflow-hidden flex flex-col">
              {/* Panel Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-[var(--border)]">
                <h2 id="panel-title" className="text-lg font-semibold flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  Komponen ({selectedComponents.length})
                </h2>
                <button
                  className="btn btn-ghost text-sm px-2 py-1 self-start"
                  onClick={() => setShowPanel(false)}
                  aria-label="Sembunyikan panel komponen"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Vehicle Selector */}
              <div className="p-4 border-b border-[var(--border)]">
                <label htmlFor="vehicle-select" className="label-field flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-[var(--accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h16M8 12l-5.5-5.5a2 2 0 010-2.828l8.485-8.485a2 2 0 012.828 0l5.5 5.5M8 12l5.5 5.5a2 2 0 002.828 0l8.485-8.485a2 2 0 000-2.828L13.5 3.5M8 12V4" />
                  </svg>
                  Model Motor
                  <span
                    className="relative group inline-flex"
                    aria-describedby="tooltip-vehicle"
                  >
                    <svg className="w-4 h-4 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span id="tooltip-vehicle" className="tooltip tooltip-top" role="tooltip">{tooltips.vehicleSelect}</span>
                  </span>
                </label>
                <select
                  id="vehicle-select"
                  className="input-field mt-1"
                  value={selectedVehicle?.id || ''}
                  onChange={(e) => handleVehicleChange(e.target.value)}
                  disabled={loading}
                  aria-describedby="vehicle-select-help"
                >
                  <option value="">Pilih model motor...</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.model})
                    </option>
                  ))}
                </select>
                {selectedVehicle && (
                  <img
                    src={motorImage(selectedVehicle.model)}
                    alt={`Yamaha ${selectedVehicle.model}`}
                    className="mt-3 w-full h-32 object-cover rounded-lg border border-[var(--border)]"
                  />
                )}
                <p id="vehicle-select-help" className="text-xs text-[var(--text-muted)] mt-1">
                  Memilih motor baru akan mereset konfigurasi komponen
                </p>
              </div>

              {/* Search & Filter */}
              <div className="p-4 border-b border-[var(--border)] space-y-3">
                <div className="relative">
                  <label htmlFor="component-search" className="sr-only">Cari komponen</label>
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    id="component-search"
                    type="search"
                    className="input-field pl-10"
                    placeholder="Cari komponen..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-describedby="search-help"
                  />
                  <span id="search-help" className="sr-only">{tooltips.searchComponents}</span>
                </div>
                <div className="flex flex-wrap gap-1" role="group" aria-label="Filter kategori komponen">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      className={`badge px-3 py-1.5 transition-all duration-200 ${
                        categoryFilter === cat
                          ? 'badge-primary shadow-[0_0_8px_rgba(6,182,212,0.3)]'
                          : 'badge bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]/30'
                      }`}
                      onClick={() => setCategoryFilter(cat)}
                      aria-pressed={categoryFilter === cat}
                    >
                      {cat === 'all' ? 'Semua' : cat}
                    </button>
                  ))}
                </div>
                <p id="filter-help" className="text-xs text-[var(--text-muted)]" aria-live="polite">
                  {filteredComponents.length} komponen tersedia {categoryFilter !== 'all' ? `di kategori "${categoryFilter}"` : ''}
                </p>
              </div>

              {/* Available Components List - Scrollable */}
              <div className="scrollable-panel flex-1 p-4" role="list" aria-label="Daftar komponen tersedia">
                {filteredComponents.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center py-8">
                    <svg className="w-12 h-12 text-[var(--text-muted)] mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                    <p className="text-[var(--text-secondary)]">
                      {components.length === 0
                        ? 'Memuat komponen...'
                        : searchQuery || categoryFilter !== 'all'
                        ? 'Tidak ada komponen yang cocok dengan filter'
                        : 'Semua komponen sudah dipilih'}
                    </p>
                    {(searchQuery || categoryFilter !== 'all') && (
                      <button
                        className="btn btn-ghost text-sm mt-2"
                        onClick={() => { setSearchQuery(''); setCategoryFilter('all'); }}
                      >
                        Reset filter
                      </button>
                    )}
                  </div>
                ) : (
                  <ul className="space-y-3" role="list">
                    {filteredComponents.map((comp) => (
                      <li
                        key={comp.id}
                        className={`card-hover group relative overflow-hidden ${
                          selectedComponentId === comp.id ? 'ring-2 ring-[var(--accent)] animate-scale-in' : ''
                        }`}
                        role="listitem"
                      >
                        <div className="flex gap-3">
                          {/* Component thumbnail placeholder */}
                          <div className="relative flex-shrink-0 w-14 h-14 rounded-lg bg-[var(--surface-hover)] border border-[var(--border)] overflow-hidden">
                            {comp.thumbnail ? (
                              <img
                                src={comp.thumbnail}
                                alt=""
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <svg className="w-7 h-7 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                              </div>
                            )}
                            {!comp.inStock && (
                              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                <span className="badge badge-error text-xs">Habis</span>
                              </div>
                            )}
                          </div>

                          {/* Component info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="font-medium text-sm truncate">{comp.name}</h3>
                                <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                                  {comp.category}
                                </p>
                                {comp.description && (
                                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1">
                                    {comp.description}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <span className="text-sm font-semibold text-[var(--accent)] whitespace-nowrap">
                                  {comp.price.toLocaleString('id-ID')} IDR
                                </span>
                                <span
                                  className="relative group inline-flex"
                                  aria-describedby={`tooltip-${comp.id}`}
                                >
                                  <button
                                    className="btn btn-ghost p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/10"
                                    aria-label={`Lihat detail ${comp.name}`}
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                  </button>
                                  <span id={`tooltip-${comp.id}`} className="tooltip tooltip-right" role="tooltip">
                                    {comp.description || 'Tidak ada deskripsi tersedia'}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Add button */}
                          <div className="flex-shrink-0 self-start">
                            <button
                              className="btn btn-primary px-3 py-2 text-sm whitespace-nowrap"
                              onClick={() => handleAddComponent(comp)}
                              disabled={loading || !comp.inStock}
                              aria-label={`Tambahkan ${comp.name} ke konfigurasi`}
                              aria-describedby={`tooltip-add-${comp.id}`}
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                              </svg>
                            </button>
                            <span id={`tooltip-add-${comp.id}`} className="sr-only">
                              Tambahkan ke konfigurasi - Harga: {comp.price.toLocaleString('id-ID')} IDR
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Selected Components Summary */}
              {selectedComponents.length > 0 && (
                <div className="p-4 border-t border-[var(--border)] bg-[var(--surface)]/50">
                  <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
                    <svg className="w-4 h-4 text-[var(--accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    Dipilih ({selectedComponents.length})
                  </h3>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedComponents.map((comp) => (
                      <div
                        key={comp.id}
                        className="flex items-center justify-between gap-2 p-2 bg-[var(--card)] rounded-lg border border-[var(--border)]"
                      >
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          <span className="text-xs font-medium text-[var(--text-primary)] truncate">{comp.name}</span>
                          <span className="badge badge-primary text-xs">{comp.category}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-sm font-medium text-[var(--accent)] whitespace-nowrap">
                            {comp.price.toLocaleString('id-ID')} IDR
                          </span>
                          <button
                            className="btn btn-ghost p-1.5 rounded text-[var(--accent-rose)] hover:bg-[var(--accent-rose)]/10"
                            onClick={() => handleRemoveComponent(comp.id)}
                            aria-label={`Hapus ${comp.name} dari konfigurasi`}
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Total Price & Apply Button */}
                  <div className="mt-4 pt-4 border-t border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[var(--text-secondary)]">Total Estimasi</span>
                      <span
                        id="total-price"
                        className="text-xl font-bold text-[var(--text-primary)]"
                        aria-describedby="total-price-help"
                      >
                        {getTotalPrice().toLocaleString('id-ID')} IDR
                      </span>
                    </div>
                    <p id="total-price-help" className="text-xs text-[var(--text-muted)]">
                      {tooltips.totalPrice}
                    </p>

                    {/* Apply Button - Prominent */}
                    <button
                      className="btn-apply group relative overflow-hidden"
                      onClick={handleApplyConfig}
                      disabled={isApplying || loading}
                      aria-describedby="tooltip-apply"
                    >
                      <span className="relative flex items-center justify-center gap-2">
                        {isApplying ? (
                          <>
                            <div className="spinner spinner-sm" aria-hidden="true" />
                            <span>Menerapkan...</span>
                          </>
                        ) : (
                          <>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            <span>Terapkan Konfigurasi</span>
                          </>
                        )}
                      </span>
                      {/* Shine effect */}
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-500" aria-hidden="true" />
                    </button>
                    <span id="tooltip-apply" className="sr-only">{tooltips.applyConfig}</span>

                    {lastApplied && (
                      <p className="text-xs text-[var(--text-muted)] text-center flex items-center justify-center gap-1.5">
                        <svg className="w-3.5 h-3.5 text-[var(--accent-emerald)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span id="last-applied-help" aria-describedby="last-applied-help">
                          Terakhir diterapkan: {lastApplied.toLocaleString('id-ID')}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Empty state when no vehicle selected */}
              {selectedComponents.length === 0 && !selectedVehicle && (
                <div className="p-8 text-center border-t border-[var(--border)]">
                  <svg className="w-16 h-16 mx-auto text-[var(--text-muted)] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h16M8 12l-5.5-5.5a2 2 0 010-2.828l8.485-8.485a2 2 0 012.828 0l5.5 5.5M8 12l5.5 5.5a2 2 0 002.828 0l8.485-8.485a2 2 0 000-2.828L13.5 3.5M8 12V4" />
                  </svg>
                  <p className="text-[var(--text-secondary)] mb-1">Pilih model motor untuk memulai</p>
                  <p className="text-xs text-[var(--text-muted)]">Konfigurasi komponen akan tersedia setelah motor dipilih</p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Toast Notifications */}
      <div
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm"
        role="region"
        aria-label="Notifikasi"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-slide-up flex items-start gap-3 p-3 rounded-lg border shadow-lg ${
              toast.type === 'success'
                ? 'bg-[var(--accent-emerald)]/10 border-[var(--accent-emerald)]/30 text-[var(--accent-emerald)]'
                : toast.type === 'error'
                ? 'bg-[var(--accent-rose)]/10 border-[var(--accent-rose)]/30 text-[var(--accent-rose)]'
                : toast.type === 'warning'
                ? 'bg-[var(--accent-amber)]/10 border-[var(--accent-amber)]/30 text-[var(--accent-amber)]'
                : 'bg-[var(--info)]/10 border-[var(--info)]/30 text-[var(--info)]'
            }`}
            role="alert"
          >
            <div className="flex-shrink-0 mt-0.5">
              {toast.type === 'success' && (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              )}
              {toast.type === 'error' && (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              )}
              {toast.type === 'warning' && (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              )}
              {toast.type === 'info' && (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
              )}
            </div>
            <p className="text-sm flex-1">{toast.message}</p>
            <button
              className="flex-shrink-0 p-1 rounded hover:bg-white/10"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              aria-label="Tutup notifikasi"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}