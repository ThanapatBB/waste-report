import { Link } from 'react-router-dom'
import { fmtDays, fmtPct, fmtTon } from '../lib/format'
import { backlogName, recName } from '../lib/model'
import ImproperValue from './ImproperValue'

// การ์ดจังหวัดบนแผนที่ · badge = ป้ายให้ตรงกับสีที่จังหวัดนี้ได้บนแผนที่
export default function MapInfoCard({ name, snap, period, badge, onClose }) {
  const levels = [recName(snap.rec_level), backlogName(snap.backlog_level)].filter(Boolean)
  return (
    <div className="info-card">
      <button className="close" aria-label="ปิด" onClick={onClose}>×</button>
      <h3>{name}</h3>
      <div className="muted small">{period}</div>
      {badge}
      <dl>
        <dt>ขยะเกิดขึ้น</dt><dd>{fmtTon(snap.waste_tpd)} ตัน/วัน</dd>
        <dt>รีไซเคิล</dt><dd>{fmtPct(snap.recycle_pct)}</dd>
        <dt>กำจัดถูกต้อง</dt><dd>{fmtPct(snap.proper_pct)}</dd>
        <dt>กำจัดไม่ถูกต้อง</dt><dd><ImproperValue pct={snap.improper_pct} compact /></dd>
        <dt title="อัตราส่วนขยะตกค้างต่อขยะเกิดขึ้นรายวัน">ตกค้าง/ขยะรายวัน</dt><dd>{fmtDays(snap.backlog_days)} เท่า</dd>
        <dt>ระดับ</dt><dd>{levels.length ? levels.join(' · ') : 'ไม่มีข้อมูล'}</dd>
      </dl>
      <Link to={`/province/${encodeURIComponent(name)}`}>ดูข้อมูลจังหวัด →</Link>
    </div>
  )
}
