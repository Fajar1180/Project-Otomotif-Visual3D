import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface Vehicle {
  id: string;
  name: string;
  model: string;
  year: number;
  basePrice: number;
  thumbnail?: string;
}

export interface Component {
  id: string;
  name: string;
  category: string;
  description?: string;
  price: number;
  inStock: boolean;
  thumbnail?: string;
  modelPath?: string;
  compatibleVehicles?: string[];
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  colorOptions?: string[];
}

export interface ConfiguratorState {
  // Vehicle selection
  selectedVehicle: Vehicle | null;
  setSelectedVehicle: (vehicle: Vehicle | null) => void;

  // Components management
  selectedComponents: Component[];
  addComponent: (component: Component) => void;
  removeComponent: (componentId: string) => void;
  clearComponents: () => void;
  updateComponentPosition: (componentId: string, position: [number, number, number]) => void;
  updateComponentRotation: (componentId: string, rotation: [number, number, number]) => void;
  updateComponentScale: (componentId: string, scale: [number, number, number]) => void;
  updateComponentColor: (componentId: string, color: string) => void;

  // Computed
  getTotalPrice: () => number;
  getComponentCount: () => number;
  isComponentSelected: (componentId: string) => boolean;

  // Async state
  loading: boolean;
  setLoading: (loading: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;

  // Data fetching
  vehicles: Vehicle[];
  setVehicles: (vehicles: Vehicle[]) => void;
  components: Component[];
  setComponents: (components: Component[]) => void;
  fetchVehicles: () => Promise<void>;
  fetchComponents: () => Promise<void>;

  // Persistence
  saveConfiguration: (name: string) => void;
  loadConfiguration: (name: string) => void;
  deleteConfiguration: (name: string) => void;
  savedConfigurations: Record<string, { vehicle: Vehicle | null; components: Component[]; timestamp: number }>;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Foto motor Yamaha (frontend/public/images/motor) — dipakai di pemilih model
export const MOTOR_IMAGES: Array<[string, string]> = [
  ['nmax', '/images/motor/yamaha-nmax.jpg'],
  ['aerox', '/images/motor/yamaha-aerox.jpg'],
  ['mio', '/images/motor/yamaha-mio.jpg'],
  ['xmax', '/images/motor/yamaha-xmax.jpg'],
  ['r15', '/images/motor/yamaha-r15.jpg'],
  ['r25', '/images/motor/yamaha-r25.jpg'],
  ['vixion', '/images/motor/yamaha-vixion.jpg'],
  ['jupiter', '/images/motor/yamaha-jupiter-z1.jpg'],
  ['vega', '/images/motor/yamaha-vega-force.jpg'],
];

export function motorImage(model?: string | null): string {
  const key = (model || '').toLowerCase();
  return MOTOR_IMAGES.find(([name]) => key.includes(name))?.[1] ?? MOTOR_IMAGES[0][1];
}

export const useConfiguratorStore = create<ConfiguratorState>()(
  persist(
    (set, get) => ({
      // Vehicle selection
      selectedVehicle: null,
      setSelectedVehicle: (vehicle) => set({ selectedVehicle: vehicle }),

      // Components management
      selectedComponents: [],
      addComponent: (component) =>
        set((state) => {
          if (state.selectedComponents.some((c) => c.id === component.id)) {
            return state;
          }
          return { selectedComponents: [...state.selectedComponents, component] };
        }),
      removeComponent: (componentId) =>
        set((state) => ({
          selectedComponents: state.selectedComponents.filter((c) => c.id !== componentId),
        })),
      clearComponents: () => set({ selectedComponents: [] }),
      updateComponentPosition: (componentId, position) =>
        set((state) => ({
          selectedComponents: state.selectedComponents.map((c) =>
            c.id === componentId ? { ...c, position } : c
          ),
        })),
      updateComponentRotation: (componentId, rotation) =>
        set((state) => ({
          selectedComponents: state.selectedComponents.map((c) =>
            c.id === componentId ? { ...c, rotation } : c
          ),
        })),
      updateComponentScale: (componentId, scale) =>
        set((state) => ({
          selectedComponents: state.selectedComponents.map((c) =>
            c.id === componentId ? { ...c, scale } : c
          ),
        })),
      updateComponentColor: (componentId, color) =>
        set((state) => ({
          selectedComponents: state.selectedComponents.map((c) =>
            c.id === componentId ? { ...c, colorOptions: [color] } : c
          ),
        })),

      // Computed
      getTotalPrice: () => {
        const { selectedVehicle, selectedComponents } = get();
        const vehiclePrice = selectedVehicle?.basePrice || 0;
        const componentsPrice = selectedComponents.reduce((sum, c) => sum + c.price, 0);
        return vehiclePrice + componentsPrice;
      },
      getComponentCount: () => get().selectedComponents.length,
      isComponentSelected: (componentId) =>
        get().selectedComponents.some((c) => c.id === componentId),

      // Async state
      loading: false,
      setLoading: (loading) => set({ loading }),
      error: null,
      setError: (error) => set({ error }),

      // Data
      vehicles: [],
      setVehicles: (vehicles) => set({ vehicles }),
      components: [],
      setComponents: (components) => set({ components }),

      // Fetch functions
      fetchVehicles: async () => {
        set({ loading: true, error: null });
        try {
          const res = await fetch(`${BASE_URL}/api/v1/vehicles?brand=Yamaha&limit=100`);
          if (!res.ok) throw new Error('Gagal memuat daftar motor');
          const data = await res.json();
          const rows = data.data || data.vehicles || [];
          set({
            vehicles: rows.map((v: Record<string, any>) => ({
              id: v.id,
              name: v.brand ? `${v.brand} ${v.model}` : v.name,
              model: v.model,
              year: v.year_end ?? v.year_start ?? v.year ?? 0,
              basePrice: v.basePrice ?? 0,
              thumbnail: motorImage(v.model),
            })),
            loading: false,
          });
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Terjadi kesalahan', loading: false });
        }
      },

      fetchComponents: async () => {
        set({ loading: true, error: null });
        try {
          const res = await fetch(`${BASE_URL}/api/components?limit=100`);
          if (!res.ok) throw new Error('Gagal memuat daftar komponen');
          const data = await res.json();
          const rows = data.data || data.components || [];
          set({
            components: rows.map((c: Record<string, any>) => ({
              ...c,
              inStock: c.inStock ?? c.in_stock ?? true,
            })),
            loading: false,
          });
        } catch (err) {
          set({ error: err instanceof Error ? err.message : 'Terjadi kesalahan', loading: false });
        }
      },

      // Saved configurations
      savedConfigurations: {},
      saveConfiguration: (name) => {
        const { selectedVehicle, selectedComponents } = get();
        set((state) => ({
          savedConfigurations: {
            ...state.savedConfigurations,
            [name]: {
              vehicle: selectedVehicle,
              components: selectedComponents,
              timestamp: Date.now(),
            },
          },
        }));
      },
      loadConfiguration: (name) => {
        const config = get().savedConfigurations[name];
        if (config) {
          set({ selectedVehicle: config.vehicle, selectedComponents: config.components });
        }
      },
      deleteConfiguration: (name) =>
        set((state) => {
          const { [name]: _, ...rest } = state.savedConfigurations;
          return { savedConfigurations: rest };
        }),
    }),
    {
      name: 'otomotif-configurator-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        selectedVehicle: state.selectedVehicle,
        selectedComponents: state.selectedComponents,
        savedConfigurations: state.savedConfigurations,
      }),
    }
  )
);

// Auth store (existing)
export interface DiagnosisState {
  symptomText: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number | null;
  setSymptomsText: (text: string) => void;
  setVehicleInfo: (make: string, model: string, year: number) => void;
  reset: () => void;
}

export const useDiagnosisStore = create<DiagnosisState>((set) => ({
  symptomText: '',
  vehicleMake: '',
  vehicleModel: '',
  vehicleYear: null,
  setSymptomsText: (text) => set({ symptomText: text }),
  setVehicleInfo: (make, model, year) => set({ vehicleMake: make, vehicleModel: model, vehicleYear: year }),
  reset: () => set({ symptomText: '', vehicleMake: '', vehicleModel: '', vehicleYear: null }),
}));

// Auth store
export interface User {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => void;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      login: (user) => set({ user, isAuthenticated: true }),
      logout: () => set({ user: null, isAuthenticated: false }),
      setUser: (user) => set({ user, isAuthenticated: !!user }),
    }),
    {
      name: 'otomotif-auth-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);