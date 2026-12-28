import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Automotive Dark Blues
        'auto-dark-900': '#020617',   // Deep navy (near black)
        'auto-dark-800': '#030b1a',   // Dark navy
        'auto-dark-700': '#0c1a2e',   // Medium-dark navy
        'auto-dark-600': '#112240',   // Medium navy
        'auto-dark-500': '#1a365d',   // Navy blue
        'auto-dark-400': '#2a4a7c',   // Lighter navy
        'auto-dark-300': '#3b5b8c',   // Muted navy
        'auto-dark-200': '#5a7ba3',   // Light navy
        'auto-dark-100': '#7a9bc0',   // Very light navy

        // Automotive Metallic Grays
        'auto-metal-900': '#1a1a2e',  // Dark metallic
        'auto-metal-800': '#252542',  // Charcoal metallic
        'auto-metal-700': '#333355',  // Medium metallic
        'auto-metal-600': '#4a4a6a',  // Steel gray
        'auto-metal-500': '#6b6b8a',  // Medium steel
        'auto-metal-400': '#8c8cab',  // Light steel
        'auto-metal-300': '#a8a8c4',  // Pale steel
        'auto-metal-200': '#c4c4dd',  // Very light steel
        'auto-metal-100': '#e0e0f0',  // Almost white steel

        // Accent colors (cyan/teal for hologram effect)
        'auto-accent': '#06b6d4',      // Cyan accent
        'auto-accent-dim': '#0891b2',  // Dimmed cyan
        'auto-accent-glow': '#22d3ee', // Glowing cyan
        'auto-accent-emerald': '#10b981', // Emerald for success states
        'auto-accent-amber': '#f59e0b',   // Amber for warnings
        'auto-accent-rose': '#f43f5e',    // Rose for errors

        // Semantic aliases for easy usage
        primary: {
          DEFAULT: '#06b6d4',
          dark: '#0891b2',
          light: '#22d3ee',
        },
        surface: {
          DEFAULT: '#030b1a',
          elevated: '#0c1a2e',
          hover: '#112240',
        },
        text: {
          primary: '#f8fafc',
          secondary: '#94a3b8',
          muted: '#64748b',
        },
        border: {
          DEFAULT: '#1e293b',
          light: '#334155',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      minHeight: {
        'canvas-3d': '60vh',
        'screen-75': '75vh',
        'screen-90': '90vh',
      },
      maxWidth: {
        '320': '320px',
        '1920': '1920px',
      },
      screens: {
        'xs': '320px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
        '3xl': '1920px',
      },
      animation: {
        'spin-slow': 'spin 3s linear infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-subtle': 'bounceSubtle 2s ease-in-out infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
      },
      keyframes: {
        bounceSubtle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
}
export default config