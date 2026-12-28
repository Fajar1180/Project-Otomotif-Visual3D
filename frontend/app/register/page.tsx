"use client"

import { useState } from "react";
import { useAuthStore } from "@/store/auth";
import Link from "next/link";

const MAX_NAME_LENGTH = 50
const MAX_EMAIL_LENGTH = 100

export default function RegisterPage() {
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const { register, isLoading, error, clearError } = useAuthStore()

  const validateField = (name: string, value: string): string | null => {
    const trimmed = value.trim()
    if (name === "fullName") {
      if (!trimmed) return "Nama wajib diisi"
      if (trimmed.length > MAX_NAME_LENGTH) return `Nama terlalu panjang (maksimal ${MAX_NAME_LENGTH} karakter)`
    }
    if (name === "email") {
      if (!trimmed) return "Email wajib diisi"
      if (trimmed.length > MAX_EMAIL_LENGTH) return `Email terlalu panjang (maksimal ${MAX_EMAIL_LENGTH} karakter)`
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "Format email tidak valid"
    }
    if (name === "password") {
      if (!trimmed) return "Kata sandi wajib diisi"
      if (trimmed.length < 8) return "Kata sandi minimal 8 karakter"
    }
    return null
  }

  const handleBlur = (name: string, value: string) => {
    const err = validateField(name, value)
    setFieldErrors((prev) => ({ ...prev, [name]: err || "" }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearError()

    const nameErr = validateField("fullName", fullName)
    const emailErr = validateField("email", email)
    const passwordErr = validateField("password", password)

    if (nameErr || emailErr || passwordErr) {
      setFieldErrors({
        fullName: nameErr || "",
        email: emailErr || "",
        password: passwordErr || "",
      })
      return
    }

    try {
      await register(fullName.trim(), email.trim(), password)
    } catch {
      // error already set in store
    }
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-8">
      <div className="responsive-container">
        <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Daftar</h2>
          <p className="text-[var(--muted-foreground)]">Buat akun baru</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium mb-1">Nama Lengkap</label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              className="w-full rounded border p-2 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onBlur={() => handleBlur("fullName", fullName)}
            />
            {fieldErrors.fullName && <p className="text-sm text-red-500 mt-1" role="alert">{fieldErrors.fullName}</p>}
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium mb-1">Email</label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              className="w-full rounded border p-2 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => handleBlur("email", email)}
            />
            {fieldErrors.email && <p className="text-sm text-red-500 mt-1" role="alert">{fieldErrors.email}</p>}
          </div>
          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium mb-1">Kata Sandi</label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              className="w-full rounded border p-2 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => handleBlur("password", password)}
            />
            <p className="text-xs text-[var(--muted-foreground)] mt-1">Minimal 8 karakter</p>
            {fieldErrors.password && <p className="text-sm text-red-500 mt-1" role="alert">{fieldErrors.password}</p>}
          </div>
          {error && (
            <div className="text-sm text-red-500" role="alert">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[var(--accent)] text-white py-2 rounded hover:opacity-90 disabled:opacity-50"
          >
            {isLoading ? "Memproses..." : "Daftar"}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--muted-foreground)]">
          Sudah punya akun?{" "}
          <Link href="/login" className="text-[var(--accent)] font-medium">Masuk</Link>
        </p>
      </div>
    </div>
  </main>
  )
}
