import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

// ความกว้างจริงของกล่อง ใช้วาด SVG ตามขนาดจอ (ตัวหนังสือไม่ย่อจนอ่านไม่ออกบนมือถือ)
export function useWidth(fallback = 640) {
  const [el, setEl] = useState(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, width || fallback]
}

export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', onChange)
      return () => m.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
