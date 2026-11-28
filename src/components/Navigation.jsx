import { useEffect } from 'react'
import { Navigate, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { useData } from '../lib/DataContext'

// เลื่อนไปยัง #ส่วน ในลิงก์ · เปิดหน้าใหม่ที่ไม่มี # ให้เริ่มจากบนสุด (กดย้อนกลับไม่บังคับเลื่อน)
export function ScrollManager() {
  const { pathname, hash } = useLocation()
  const type = useNavigationType()

  useEffect(() => {
    if (!hash && type !== 'POP') window.scrollTo(0, 0)
    // เฉพาะตอนเปลี่ยนหน้า การเปลี่ยนตัวเลือกในหน้าเดิมไม่เลื่อน
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  useEffect(() => {
    if (!hash) return
    // รอหัวเว็บวัดความสูง (--header-h) ก่อนเลื่อน
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 80)
    return () => clearTimeout(t)
  }, [pathname, hash])

  return null
}

// ลิงก์ /summary เดิม: มี ?p= ไปประวัติกลุ่มของจังหวัดนั้น ไม่มีไปส่วนการย้ายกลุ่มในภาพรวม (คง ?g= ไว้)
export function SummaryRedirect() {
  const { yearly } = useData()
  const [params] = useSearchParams()
  const p = params.get('p')
  if (p && yearly.provinces[p]) return <Navigate to={`/province/${encodeURIComponent(p)}#history`} replace />
  const next = new URLSearchParams(params)
  next.delete('p')
  const q = next.toString()
  return <Navigate to={`/overview${q ? `?${q}` : ''}#moves`} replace />
}
