// ช่วงและขีดบนแกนตั้งของกราฟ ทุกฟังก์ชันคืนรายการขีดจากต่ำไปสูง (ขีดแรกและขีดสุดท้าย = ขอบแกน)
// ไฟล์นี้ไม่ import อะไร ทดสอบแยกได้

// ตัดเศษจากการคูณทศนิยม เช่น 0.1 * 3
const clean = (v) => Number(v.toFixed(6))
const between = (lo, step, count) => Array.from({ length: count + 1 }, (_, i) => clean(lo + i * step))

// ระยะห่างขีดแบบเลขกลม ที่ไม่เล็กกว่า raw
function niceStep(raw) {
  const pow = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw * (1 - 1e-9))
}

// เต็มช่วง: เริ่มจาก 0 ถึงค่าสูงสุด (หรือถึง fixedMax เช่น 100%)
export function fullTicks(values, fixedMax) {
  if (fixedMax) return between(0, fixedMax / 4, 4)
  const max = Math.max(0, ...values) || 1
  const step = niceStep(max / 4)
  return between(0, step, Math.max(1, Math.ceil(max / step)))
}

// พอดีกับข้อมูล: ตัดช่วงว่างออก ขอบแกนเป็นเลขกลมที่ครอบทุกค่า ไม่ต่ำกว่า 0 และไม่เกิน limit
export function fitTicks(values, limit = Infinity) {
  if (!values.length) return fullTicks(values, Number.isFinite(limit) ? limit : undefined)
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (min === max) {
    min -= 1
    max += 1
  }
  const step = niceStep((max - min) / 4)
  const lo = Math.max(0, Math.floor(min / step) * step)
  const hi = Math.min(limit, Math.ceil(max / step) * step)
  return between(lo, step, Math.max(1, Math.round((hi - lo) / step)))
}

// กำหนดเอง: แบ่งช่วงเป็น 4 ส่วนเท่ากัน · ค่าที่ใช้ไม่ได้ (ว่าง กลับด้าน หรือเกินขอบเขต) คืน null
export function customTicks(from, to, limit = Infinity) {
  if (String(from).trim() === '' || String(to).trim() === '') return null
  const lo = Number(from)
  const hi = Number(to)
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo < 0 || hi > limit || lo >= hi) return null
  return between(lo, (hi - lo) / 4, 4)
}
