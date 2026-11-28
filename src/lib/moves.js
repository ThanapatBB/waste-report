// กฎการย้ายกลุ่มที่ใช้ร่วมกันระหว่างหน้าภาพรวมและหน้าจังหวัด
// ทิศทางอิงลำดับเลขกลุ่มที่กำหนดไว้ (เลขน้อย = ลำดับดีกว่า) ไม่ได้ยืนยันว่าตัวชี้วัดทุกตัวเปลี่ยนไปทางเดียวกัน
// ไฟล์นี้ไม่ import อะไร ทดสอบแยกได้

export const MOVE_NOTE = 'ดีขึ้น/แย่ลง ตัดสินตามลำดับกลุ่ม (1 → 5) เทียบปีก่อน ไม่ได้แปลว่าตัวชี้วัดทุกตัวดีขึ้นหรือแย่ลง และกลุ่มเดิมตัวเลขอาจเปลี่ยนได้'

export const MOVE_KEYS = ['up', 'down', 'same']
export const MOVE_WORDS = { up: 'ดีขึ้น', down: 'แย่ลง', same: 'อยู่กลุ่มเดิม', missing: 'ไม่มีข้อมูล' }

const missing = (x) => x == null || Number.isNaN(x)

// 'up' = ย้ายไปกลุ่มลำดับดีกว่า, 'down' = ลำดับแย่กว่า, 'same' = กลุ่มเดิม, 'missing' = ข้อมูลไม่ครบสองปี
export function moveStatus(prev, cur) {
  if (missing(prev) || missing(cur)) return 'missing'
  return cur < prev ? 'up' : cur > prev ? 'down' : 'same'
}

// กลุ่มของแต่ละปี + ผลเทียบปีก่อน · ปีแรกของข้อมูล status = null (ไม่มีปีก่อนให้เทียบ)
export function pathOf(clusters, years) {
  return years.map((y, i) => {
    const g = clusters[i] ?? null
    const prevG = i ? (clusters[i - 1] ?? null) : null
    return { y, i, g, prevY: i ? years[i - 1] : null, prevG, status: i ? moveStatus(prevG, g) : null }
  })
}

// จำนวนจังหวัดแต่ละสถานะของปีลำดับที่ i (i >= 1) · paths = [{ name, path }]
export function countMoves(paths, i) {
  const c = { up: 0, down: 0, same: 0, missing: 0, total: paths.length }
  paths.forEach(({ path }) => (c[path[i].status] += 1))
  return c
}
