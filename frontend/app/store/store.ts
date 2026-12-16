import { create } from "zustand"

export interface ConfigPart {
  category: string
  part: string
}

export interface ConfigState {
  selectedParts: Record<string, string>
  configId: string
  setSelectedParts: (parts: Record<string, string>) => void
  togglePart: (category: string, part: string) => void
  clearParts: () => void
  setConfigId: (id: string) => void
  saveConfiguration: () => Promise<void>
}

const defaultConfigId = ""

export const useConfiguratorStore = create<ConfigState>()((set, get) => ({
  selectedParts: {},
  configId: defaultConfigId,

  setSelectedParts: (parts: Record<string, string>) => set({ selectedParts: parts }),

  togglePart: (category: string, part: string) =>
    set((state: any) => {
      const { selectedParts } = state
      if (selectedParts[category] === part) {
        const newParts = { ...selectedParts }
        delete newParts[category]
        return { selectedParts: newParts }
      } else {
        return { selectedParts: { ...selectedParts, [category]: part } }
      }
    }),

  clearParts: () => set({ selectedParts: {} }),

  setConfigId: (id: string) => set({ configId: id }),

  saveConfiguration: async () => {
    const selectedParts = get().selectedParts
    const configId = get().configId
    try {
      const token = typeof window !== "undefined"
        ? localStorage.getItem("otomotif_auth_token")
        : null

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1/users/me/configuration`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            config_id: configId,
            selected_parts: selectedParts,
          }),
        }
      )
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.detail || "Gagal menyimpan konfigurasi")
      }
      const data = await res.json()
      if (data.config_id) {
        set({ configId: data.config_id })
      }
      return data
    } catch (e: any) {
      console.error("saveConfiguration error:", e)
      throw e
    }
  },
}))
