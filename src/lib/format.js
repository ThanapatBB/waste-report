// กฎตัวเลขตาม WEB_SPEC ข้อ 8.5 · ค่าที่ไม่มีข้อมูลต้องไม่ถูกแสดงเป็น 0
const NO_DATA = 'ไม่มีข้อมูล'
const has = (x) => x != null && Number.isFinite(x)

export const fmtTon = (x) => (has(x) ? Math.round(x).toLocaleString('en-US') : NO_DATA)
export const fmtPct = (x) => (has(x) ? `${x.toFixed(1)}%` : NO_DATA)
export const fmtDays = (x) => (has(x) ? Math.round(x).toLocaleString('en-US') : NO_DATA)
export const fmtSigned = (x, digits = 1) => {
  if (!has(x)) return NO_DATA
  const abs = Math.abs(x).toFixed(digits)
  if (Number(abs) === 0) return `±${abs}`
  return `${x > 0 ? '+' : '−'}${abs}`
}
