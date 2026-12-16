"use client"

import { useState } from 'react'

export interface TooltipProps {
  title: string
  placement?: 'top' | 'bottom' | 'left' | 'right'
  delayDuration?: number
}

export function Tooltip({ title, placement = 'top', delayDuration = 300 }: TooltipProps) {
  const [show, setShow] = useState(false)

  const showTooltip = () => {
    setShow(true)
  }

  const hideTooltip = () => {
    setShow(false)
    setTimeout(() => setShow(false), delayDuration)
  }

  return (
    <div
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
    >
      <span
        className={`relative inline inline-block cursor-help`}
      >
        {title}
      </span>
      {show && (
        <div
          className={`absolute z-50 mt-2 max-w-xs px-2 py-1 text-sm text-[var(--foreground)] bg-[var(--card)] border border-[var(--border)] rounded-md shadow-sm opacity-0 transition-opacity duration-200 ${placement === 'top' ? 'bottom-full -mb-2' : placement === 'bottom' ? 'top-full mb-2' : placement === 'left' ? 'right-full -mr-2' : 'left-full -ml-2'}`}
        >
          {title}
        </div>
      )}
    </div>
  )
}