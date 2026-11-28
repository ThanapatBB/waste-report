import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const GAP = 8

// กล่องลอยอยู่เหนือจุดที่ชี้ (ที่ไม่พอจะลงไปด้านล่าง) และไม่ล้นขอบจอ
function TipBox({ id, anchor, onClose, children }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const place = () => {
      const box = ref.current
      if (!box) return
      if (!anchor.isConnected) return onClose()
      const r = anchor.getBoundingClientRect()
      const vw = document.documentElement.clientWidth
      const vh = window.innerHeight
      const w = box.offsetWidth
      const h = box.offsetHeight
      const left = Math.max(GAP, Math.min(r.left + r.width / 2 - w / 2, vw - w - GAP))
      let top = r.top - h - GAP
      if (top < GAP) top = Math.max(GAP, Math.min(r.bottom + GAP, vh - h - GAP))
      box.style.left = `${left}px`
      box.style.top = `${top}px`
      // เลื่อนจนจุดที่ชี้พ้นจอ ซ่อนกล่องไว้
      box.style.visibility = r.bottom < 0 || r.top > vh ? 'hidden' : 'visible'
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  })

  // แตะ/คลิกที่อื่น หรือกด Esc เพื่อปิด
  useEffect(() => {
    const down = (e) => !anchor.contains(e.target) && onClose()
    const key = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key)
    }
  }, [anchor, onClose])

  return createPortal(
    <div ref={ref} id={id} role="tooltip" className="tip">
      {children}
    </div>,
    document.body,
  )
}

/**
 * tooltip ที่เปิดได้ด้วยเมาส์ คีย์บอร์ด (focus) และการแตะ
 * render(key) = เนื้อหาของจุดนั้น คำนวณใหม่ทุกครั้ง จึงตรงกับปี/ตัวกรองปัจจุบันเสมอ
 * ใช้: const tip = useTooltip(render) → <button {...tip.bind(key)}> และวาง {tip.node} ไว้ในคอมโพเนนต์
 */
export function useTooltip(render) {
  const [open, setOpen] = useState(null)
  const id = useId()
  const close = useCallback(() => setOpen(null), [])

  // ออกจากจุดหนึ่งปิดเฉพาะกล่องของจุดนั้น (เลื่อนหน้าจอผ่านจุดอื่นใต้เมาส์ ต้องไม่ปิดกล่องที่เปิดด้วยคีย์บอร์ด)
  const leave = (e) => {
    const anchor = e.currentTarget
    setOpen((o) => (o?.anchor === anchor ? null : o))
  }

  const bind = (key) => {
    const show = (e) => setOpen({ key, anchor: e.currentTarget })
    return {
      onPointerEnter: (e) => e.pointerType === 'mouse' && show(e),
      onPointerLeave: (e) => e.pointerType === 'mouse' && leave(e),
      onFocus: show,
      onBlur: leave,
      onClick: show,
      'aria-describedby': open?.key === key ? id : undefined,
    }
  }

  const content = open ? render(open.key) : null
  const node = content ? (
    <TipBox id={id} anchor={open.anchor} onClose={close}>
      {content}
    </TipBox>
  ) : null

  return { bind, node, activeKey: open?.key ?? null }
}
