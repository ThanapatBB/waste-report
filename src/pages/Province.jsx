import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { usePageTitle } from '../lib/usePageTitle'
import { provinceActions } from '../lib/policy'
import { useData } from '../lib/DataContext'
import { useSelection } from '../lib/SelectionContext'
import { YEARS } from '../lib/data'
import { BACKLOG_LEVEL, CLUSTER5, MUTED, SERIES } from '../lib/colors'
import { fmtDays, fmtPct, fmtSigned, fmtTon } from '../lib/format'
import { clusterColor } from '../lib/model'
import { Badge, Card, Header, TwoColumn } from '../components/Layout'
import { KpiCard, SeriesLegend, StackedBar100 } from '../components/charts'
import ThailandMap from '../components/ThailandMap'
import ImproperValue from '../components/ImproperValue'
import EmptyState from '../components/EmptyState'
import TrendLines from '../components/TrendLines'
import { GroupHistory } from '../components/GroupMoves'
import { MOVE_NOTE } from '../lib/moves'

const LAST = YEARS.length - 1
const PREV = LAST - 1

// ความต่างจากปีก่อน ข้อมูลไม่ครบไม่คำนวณ
const diffPp = (a, b) => (a == null || b == null ? 'เทียบไม่ได้' : `${fmtSigned(b - a)} pp`)
const diffTon = (a, b) => (a == null || b == null ? 'เทียบไม่ได้' : `${b > a ? '+' : b < a ? '−' : '±'}${fmtTon(Math.abs(b - a))} ตัน`)

export default function Province() {
  const { yearly, names } = useData()
  const { name } = useParams()
  const navigate = useNavigate()
  const { province, setProvince } = useSelection()
  // ลำดับ: ชื่อใน URL → จังหวัดที่เลือกจากหน้าอื่น (ไม่มีค่าเริ่มต้น ให้ผู้ใช้เลือกเอง)
  const selected = [name, province].find((n) => n && yearly.provinces[n])
  usePageTitle(selected || 'ค้นหาจังหวัด')
  useEffect(() => {
    if (name && yearly.provinces[name]) setProvince(name)
  }, [name, setProvince, yearly])
  const go = useCallback((n) => navigate(`/province/${encodeURIComponent(n)}`), [navigate])
  const grey = useCallback(() => MUTED, [])

  // ล้างจังหวัดที่เลือก (ทั้งใน URL และที่จำไว้) กลับไปหน้าภาพรวมประเทศไทย
  const reset = useCallback(() => {
    setProvince('')
    navigate('/province')
  }, [navigate, setProvince])

  if (!selected)
    return (
      <>
        <Header title="เจาะลึกรายจังหวัด" subtitle="ขยะบ้านคุณถูกจัดการอย่างไร เทียบกับกลุ่มและทั้งประเทศ" />
        <EmptyState top={<ProvinceSearch names={names} onPick={go} />} map={<ThailandMap colorOf={grey} onSelect={go} />} />
      </>
    )
  return <ProvinceDetail selected={selected} go={go} reset={reset} />
}

function ProvinceDetail({ selected, go, reset }) {
  const data = useData()
  const { yearly, names } = data
  const p = yearly.provinces[selected]
  // ตัวกรองของตารางในภาพรวมที่กดเข้ามา (ถ้ามี)
  const fromMoves = useLocation().state?.fromMoves ?? ''
  const colorOf = useCallback((n) => (n === selected ? (CLUSTER5[p.cluster[LAST] - 1] ?? MUTED) : MUTED), [selected, p])

  const nat = yearly.national[YEARS[LAST]]
  const natPct = (k) => (nat[k] / nat.waste_tpd) * 100
  const last = p.rows[LAST]
  const kgPerPerson = last.population && last.waste_generated_tpd != null ? (last.waste_generated_tpd * 1000) / last.population : null

  // ค่าเฉลี่ยกลุ่มปีล่าสุด (ถ่วงตามปริมาณ)
  const c = p.cluster[LAST]
  const groupRows = names.filter((n) => yearly.provinces[n].cluster[LAST] === c).map((n) => yearly.provinces[n].rows[LAST])
  const groupPct = (k) => {
    const known = groupRows.filter((r) => r[k] != null && r.waste_generated_tpd != null)
    return (known.reduce((a, r) => a + r[k], 0) / known.reduce((a, r) => a + r.waste_generated_tpd, 0)) * 100
  }

  // ตัวเลขจริงสามด้านของปีล่าสุด พร้อมปีก่อน
  const handled = [
    { label: '% รีไซเคิล', pct: p.recycle_pct, tpd: 'waste_recycled_tpd', nk: 'recycle_tpd' },
    { label: '% กำจัดถูกต้อง', pct: p.proper_pct, tpd: 'waste_proper_tpd', nk: 'proper_tpd' },
    { label: '% กำจัดไม่ถูกต้อง', pct: p.improper_pct, tpd: 'waste_improper_tpd', nk: 'improper_tpd' },
  ]
  const prevRow = p.rows[PREV]
  const backlog = p.rows.map((r) => r.waste_backlog_t)

  // ข้อควรตรวจสอบข้อมูล
  const properZeroYears = YEARS.filter((_, i) => p.rows[i].waste_proper_tpd === 0)
  const backlogRepeat = p.rows[5].waste_backlog_t != null && p.rows[5].waste_backlog_t === p.rows[4].waste_backlog_t
  const warnings = [
    properZeroYears.length > 1 && `กำจัดถูกต้องเป็น 0 ในปี ${properZeroYears.join(', ')}`,
    backlogRepeat && 'ขยะตกค้างปี 2567 เท่ากับปี 2566 (อาจใช้ค่าซ้ำปีก่อน)',
    'GPP ปี 2567–2568 เป็นค่าประมาณ',
  ].filter(Boolean)

  // สิ่งที่ควรทำ: กฎจากข้อมูลของจังหวัดนี้ พร้อมเหตุผลที่เป็นตัวเลข (ดู lib/policy.js)
  const actions = provinceActions(data, selected)

  const compare = [
    { name: 'นำกลับมาใช้', k: 'waste_recycled_tpd', nk: 'recycle_tpd', mine: p.recycle_pct[LAST] },
    { name: 'กำจัดถูกต้อง', k: 'waste_proper_tpd', nk: 'proper_tpd', mine: p.proper_pct[LAST] },
    { name: 'กำจัดไม่ถูกต้อง', k: 'waste_improper_tpd', nk: 'improper_tpd', mine: p.improper_pct[LAST] },
  ]

  const left = (
    <>
      <ProvinceSearch names={names} onPick={go} />
      <div className="back-row">
        <Link className="back-btn" to={{ pathname: '/overview', search: fromMoves, hash: '#moves' }}>
          <span aria-hidden>‹</span> กลับตารางสรุปจังหวัด
        </Link>
        <button type="button" className="back-th" onClick={reset}>← กลับหน้าประเทศไทย</button>
      </div>

      <Card>
        <div className="muted">{p.region} · ปี {YEARS[LAST]}</div>
        <h2 className="province-title">{selected}</h2>
        {c == null ? (
          <p className="muted">ไม่มีข้อมูลกลุ่มของปี {YEARS[LAST]}</p>
        ) : (
          <>
            <Badge color={clusterColor(c)}>กลุ่ม {c} {yearly.cluster_names[c]}</Badge>
            <p className="muted small">
              กลุ่มปัจจุบันตามผลจัดกลุ่มการกำจัดรายปี ·{' '}
              <Link to={`/clusters?c=${c}&year=${YEARS[LAST]}`}>ดูลักษณะของกลุ่มและจังหวัดอื่นในกลุ่ม</Link>
            </p>
          </>
        )}
      </Card>

      <div className="kpi-grid">
        <KpiCard
          label={`ขยะเกิดขึ้น ${YEARS[LAST]}`}
          value={`${fmtTon(p.waste_tpd[LAST])} ตัน/วัน`}
          sub={<>ปี {YEARS[PREV]}: {fmtTon(p.waste_tpd[PREV])} ตัน/วัน{kgPerPerson && <span className="block">{kgPerPerson.toFixed(2)} กก./คน/วัน</span>}</>}
        />
        {handled.map((m) => (
          <KpiCard
            key={m.label}
            label={m.label}
            value={m.nk === 'improper_tpd' && m.pct[LAST] != null ? <ImproperValue pct={m.pct[LAST]} /> : fmtPct(m.pct[LAST])}
            sub={
              <>
                {fmtTon(last[m.tpd])} ตัน/วัน
                <span className="block">ปี {YEARS[PREV]}: {fmtPct(m.pct[PREV])} ({diffPp(m.pct[PREV], m.pct[LAST])})</span>
                <span className="block">ประเทศ {fmtPct(natPct(m.nk))}</span>
              </>
            }
          />
        ))}
        <KpiCard
          label="ขยะตกค้าง"
          value={`${fmtTon(last.waste_backlog_t)} ตัน`}
          sub={
            <>
              ปี {YEARS[PREV]}: {fmtTon(prevRow.waste_backlog_t)} ตัน ({diffTon(prevRow.waste_backlog_t, last.waste_backlog_t)})
              <span className="block">เท่ากับ {fmtDays(p.backlog_days[LAST])} เท่าของขยะรายวัน (อัตราส่วน ไม่ใช่จำนวนวันค้างจริง)</span>
            </>
          }
        />
      </div>

      <Card title="7 ปี ขยะจังหวัดนี้ไปไหน">
        <SeriesLegend items={[{ name: 'รีไซเคิล', color: SERIES.recycle }, { name: 'กำจัดถูกต้อง', color: SERIES.proper }, { name: 'กำจัดไม่ถูกต้อง', color: SERIES.improper }]} />
        <StackedBar100
          ariaLabel="สัดส่วนการจัดการขยะรายปี"
          columns={YEARS.map((y, i) => ({
            label: String(y),
            top: fmtPct(p.improper_pct[i]),
            sub: p.cluster[i] == null ? <span className="muted small">ไม่มีข้อมูล</span> : <Badge color={clusterColor(p.cluster[i])}>กลุ่ม {p.cluster[i]}</Badge>,
            tip: (
              <>
                <b>{selected} · ปี {y}</b>
                <div className="tip-sub">{i ? `ความต่างเทียบปี ${y - 1}` : 'ปีแรกของข้อมูล'}</div>
                {handled.map((m) => (
                  <div key={m.label} className="tip-row">
                    <span>{m.label}</span>
                    <b>{fmtPct(m.pct[i])}</b>
                    {i > 0 && <span className="tip-diff">{diffPp(m.pct[i - 1], m.pct[i])}</span>}
                  </div>
                ))}
              </>
            ),
            parts: [
              { name: 'รีไซเคิล', value: p.recycle_pct[i], color: SERIES.recycle },
              { name: 'กำจัดถูกต้อง', value: p.proper_pct[i], color: SERIES.proper },
              { name: 'กำจัดไม่ถูกต้อง', value: p.improper_pct[i], color: SERIES.improper },
            ],
          }))}
        />
        <p className="muted small">ตัวเลขเหนือแท่ง = % กำจัดไม่ถูกต้อง · ชี้หรือแตะแท่งเพื่อดูค่าและความต่างจากปีก่อน</p>
      </Card>

      <Card title="ขยะตกค้างย้อนหลัง (ตัน)">
        <TrendLines
          years={YEARS}
          ariaLabel={`ขยะตกค้างรายปีของ${selected} หน่วยตัน`}
          series={[{ key: 'bl', name: 'ขยะตกค้าง', color: BACKLOG_LEVEL[2], values: backlog }]}
          format={(v) => `${fmtTon(v)} ตัน`}
          formatDiff={(d) => `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmtTon(Math.abs(d))} ตัน`}
          formatTick={(v) => (v >= 1e6 ? `${v / 1e6} ล้าน` : fmtTon(v))}
          height={220}
        />
      </Card>

      <Card id="history" className="page-section" title={`ประวัติการอยู่กลุ่ม ${YEARS[0]}–${YEARS[LAST]}`}>
        <GroupHistory yearly={yearly} name={selected} />
        <p className="muted small">{MOVE_NOTE}</p>
      </Card>

      <div className="grid-2">
        <Card title={`ดีกว่าหรือแย่กว่า เมื่อเทียบกลุ่มและทั้งประเทศ (${YEARS[LAST]})`}>
          {compare.map((m) => (
            <div key={m.name} className="compare">
              <div className="small"><b>{m.name}</b></div>
              {[
                ['จังหวัดนี้', m.mine, 'var(--ink)'],
                [`กลุ่ม ${c}`, groupPct(m.k), clusterColor(c)],
                ['ทั้งประเทศ', natPct(m.nk), 'var(--ink2)'],
              ].map(([label, v, color]) => (
                <div key={label} className="compare-row">
                  <span>{label}</span>
                  <span className="rank-track"><span style={{ width: `${v}%`, background: color }} /></span>
                  <span>{fmtPct(v)}</span>
                </div>
              ))}
            </div>
          ))}
        </Card>
        <Card title="ประเด็นที่ควรตรวจสอบและติดตาม">
          {warnings.length > 0 && (
            <div className="warn-box">
              <b>ข้อควรตรวจสอบข้อมูล</b>
              <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </div>
          )}
          <ol className="policy-list">
            {actions.map(([title, why]) => (
              <li key={title}>
                <b>{title}</b>
                <span className="muted small">{why}</span>
              </li>
            ))}
          </ol>
          <p className="muted small policy-note">
            แนวทางประกอบการพิจารณา สร้างจากข้อมูลของจังหวัดนี้เทียบกับทั้งประเทศ (ปี {YEARS[LAST]}) และทิศทาง 7 ปี การย้ายกลุ่มอย่างเดียวไม่บอกสาเหตุ
            · ตัวเลข “วัน” ของขยะตกค้างคืออัตราส่วนต่อขยะรายวัน ไม่ใช่จำนวนวันค้างจริง ·{' '}
            <Link to={`/clusters?c=${c}&year=${YEARS[LAST]}`}>ดูข้อเสนอของกลุ่ม {c}</Link>
          </p>
        </Card>
      </div>
    </>
  )

  return (
    <>
      <Header title="เจาะลึกรายจังหวัด" subtitle="ขยะบ้านคุณถูกจัดการอย่างไร เทียบกับกลุ่มและทั้งประเทศ" />
      <TwoColumn left={left} right={<ThailandMap colorOf={colorOf} selected={selected} onSelect={go} onReset={reset} />} />
    </>
  )
}

function ProvinceSearch({ names, onPick }) {
  const [q, setQ] = useState('')
  const hits = q ? names.filter((n) => n.includes(q.trim())).slice(0, 8) : []
  return (
    <div className="search">
      <label htmlFor="province-search" className="sr-only">ค้นหาจังหวัด</label>
      <input
        id="province-search"
        placeholder="ค้นหาจังหวัด…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && hits[0] && (onPick(hits[0]), setQ(''))}
      />
      {hits.length > 0 && (
        <ul className="search-hits">
          {hits.map((n) => <li key={n}><button onClick={() => (onPick(n), setQ(''))}>{n}</button></li>)}
        </ul>
      )}
    </div>
  )
}
