// ส่วนแสดงการย้ายกลุ่มที่ใช้ร่วมกันระหว่างหน้าภาพรวมและหน้าจังหวัด (กฎอยู่ใน lib/moves.js)
import { Link, useLocation } from 'react-router-dom'
import { YEARS } from '../lib/data'
import { CLUSTER5, CLUSTER5_FG, DELTA } from '../lib/colors'
import { fmtPct, fmtSigned } from '../lib/format'
import { useWidth } from '../lib/hooks'
import { countMoves, MOVE_KEYS, MOVE_WORDS, moveLevels, pathOf } from '../lib/moves'
import { useTooltip } from './Tooltip'
import TrendLines from './TrendLines'

const LOOK = {
  up: { word: MOVE_WORDS.up, icon: '▲', color: DELTA.better },
  same: { word: MOVE_WORDS.same, icon: '●', color: 'var(--ink2)' },
  down: { word: MOVE_WORDS.down, icon: '▼', color: DELTA.worse },
  missing: { word: MOVE_WORDS.missing, icon: '–', color: 'var(--ink2)' },
}

const METRICS = [
  { k: 'recycle_pct', label: 'นำกลับมาใช้' },
  { k: 'proper_pct', label: 'กำจัดถูกต้อง' },
  { k: 'improper_pct', label: 'กำจัดไม่ถูกต้อง' },
]

const groupText = (yearly, g) => (g == null ? 'ไม่มีข้อมูลกลุ่ม' : `กลุ่ม ${g} ${yearly.cluster_names[g]}`)

// ป้ายเลขกลุ่ม สีชุดเดียวกับแผนที่
export function GroupChip({ g, children }) {
  if (g == null) return <span className="muted">ไม่มีข้อมูล</span>
  return (
    <span className="group-chip" style={{ background: CLUSTER5[g - 1], color: CLUSTER5_FG[g - 1] }}>
      {children ?? g}
    </span>
  )
}

export function Verdict({ status }) {
  const L = LOOK[status]
  return (
    <span className="move-result" style={{ color: L.color, background: `color-mix(in oklab, ${L.color} 14%, transparent)` }}>
      {L.icon} {L.word}
    </span>
  )
}

// รายละเอียดการเปลี่ยนของจังหวัดหนึ่งในปีหนึ่ง: คู่กลุ่ม สถานะ และตัวชี้วัดสองปี
function MoveDetail({ yearly, name, step }) {
  const p = yearly.provinces[name]
  return (
    <>
      <b>{name} · ปี {step.y} เทียบปี {step.prevY}</b>
      <div>{groupText(yearly, step.prevG)} → {groupText(yearly, step.g)}</div>
      <div style={{ color: LOOK[step.status].color, fontWeight: 700 }}>
        {LOOK[step.status].icon} {LOOK[step.status].word}
        {moveLevels(step) > 0 && ` ${moveLevels(step)} ระดับ (ตามลำดับกลุ่ม)`}
      </div>
      <table className="tip-table">
        <thead>
          <tr><th /><th>{step.prevY}</th><th>{step.y}</th><th>ต่าง</th></tr>
        </thead>
        <tbody>
          {METRICS.map((m) => {
            const a = p[m.k][step.i - 1]
            const b = p[m.k][step.i]
            return (
              <tr key={m.k}>
                <th>{m.label}</th>
                <td>{fmtPct(a)}</td>
                <td>{fmtPct(b)}</td>
                <td>{a == null || b == null ? 'ไม่มีข้อมูล' : `${fmtSigned(b - a)} pp`}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

// กราฟจำนวนจังหวัดที่ดีขึ้น/แย่ลงในแต่ละปี · paths = [{ name, path }]
export function CountChart({ paths, year }) {
  const years = YEARS.slice(1)
  const counts = years.map((_, k) => countMoves(paths, k + 1))
  return (
    <TrendLines
      years={years}
      selected={year}
      ariaLabel="จำนวนจังหวัดที่ดีขึ้นและแย่ลงตามลำดับกลุ่มในแต่ละปี"
      series={[
        { key: 'up', name: 'จำนวนจังหวัดที่ดีขึ้น', color: DELTA.better, values: counts.map((c) => c.up) },
        { key: 'down', name: 'จำนวนจังหวัดที่แย่ลง', color: DELTA.worse, values: counts.map((c) => c.down) },
      ]}
      format={(v) => `${v} จังหวัด`}
      formatTick={(v) => String(Math.round(v * 10) / 10)}
      renderTip={(k) => {
        const c = counts[k]
        return (
          <>
            <b>ปี {years[k]} เทียบปี {years[k] - 1}</b>
            {MOVE_KEYS.map((s) => (
              <div key={s} className="tip-row" style={{ color: LOOK[s].color }}>
                <span>{LOOK[s].icon} {LOOK[s].word}</span>
                <b>{c[s]} จังหวัด</b>
              </div>
            ))}
            {c.missing > 0 && <div className="tip-row"><span>ไม่มีข้อมูล</span><b>{c.missing} จังหวัด</b></div>}
            <div className="tip-sub">รวมในตัวกรอง {c.total} จังหวัด · อิงลำดับกลุ่ม</div>
          </>
        )
      }}
    />
  )
}

// ตารางจังหวัด × ปี ว่าดีขึ้น/แย่ลง/อยู่กลุ่มเดิม
export function MoveMatrix({ yearly, rows, year, onOpen }) {
  const iYear = YEARS.indexOf(year)
  const { search } = useLocation()
  const tip = useTooltip((key) => {
    const [name, i] = key.split('|')
    const row = rows.find((r) => r.name === name)
    return row && <MoveDetail yearly={yearly} name={name} step={row.path[+i]} />
  })
  return (
    <>
      <div className="matrix-scroll" role="region" aria-label="ตารางผลรายปี เลื่อนแนวนอนได้" tabIndex={0}>
        <table className="data-table move-matrix">
          <caption className="sr-only">ผลรายปีของจังหวัด แต่ละปีเทียบปีก่อนหน้า</caption>
          <thead>
            <tr>
              <th scope="col">จังหวัด</th>
              {YEARS.slice(1).map((y) => (
                <th scope="col" key={y} className={y === year ? 'is-cur' : ''}>{y}{y === year && <small>ปีที่เลือก</small>}</th>
              ))}
              <th scope="col">กลุ่ม<small>ปี {year}</small></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, path }) => (
              <tr key={name}>
                {/* ส่งตัวกรองปัจจุบันไปด้วย หน้าจังหวัดจะพากลับมาที่ตารางเดิมได้ */}
                <th scope="row"><Link to={`/province/${encodeURIComponent(name)}`} state={{ fromMoves: search }} onClick={onOpen}>{name}</Link></th>
                {path.slice(1).map((step) => (
                  <td key={step.y} className={step.y === year ? 'is-cur' : ''}>
                    <button
                      type="button"
                      className="move-cell"
                      aria-label={`${name} ปี ${step.y} เทียบปี ${step.prevY} ${LOOK[step.status].word}`}
                      {...tip.bind(`${name}|${step.i}`)}
                    >
                      <Verdict status={step.status} />
                    </button>
                  </td>
                ))}
                <td><GroupChip g={path[iYear].g} /></td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={YEARS.length + 1} className="matrix-empty">ไม่พบจังหวัดตามเงื่อนไข ลองเปลี่ยนคำค้นหรือสถานะ</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {tip.node}
    </>
  )
}

// กราฟเส้นกลุ่มรายปีของจังหวัด: กลุ่ม 1 อยู่บน เส้นขึ้น = ย้ายไปลำดับดีกว่า
function GroupLine({ yearly, name, path }) {
  const groups = yearly.cluster_ids
  const [ref, W] = useWidth()
  const H = 250
  const pad = { l: 44, r: 8, t: 20, b: 30 }
  const inset = 20
  const step = (W - pad.l - pad.r - inset * 2) / (path.length - 1)
  const x = (i) => pad.l + inset + i * step
  const g0 = groups[0]
  const g1 = groups.at(-1)
  const y = (g) => pad.t + ((g - g0) / (g1 - g0 || 1)) * (H - pad.t - pad.b)
  const tip = useTooltip((i) => {
    const s = path[i]
    return s.status == null ? (
      <>
        <b>{name} · ปี {s.y}</b>
        <div>{groupText(yearly, s.g)}</div>
        <div className="tip-sub">ปีแรกของข้อมูล ไม่มีปีก่อนให้เทียบ</div>
      </>
    ) : (
      <MoveDetail yearly={yearly} name={name} step={s} />
    )
  })

  return (
    <div ref={ref} className="plot">
      <svg width={W} height={H} role="group" aria-label={`กลุ่มรายปีของ${name}`}>
        {groups.map((k) => (
          <g key={k}>
            <line x1={pad.l} x2={W - pad.r} y1={y(k)} y2={y(k)} stroke="var(--line)" />
            <circle cx={16} cy={y(k)} r="11" fill={CLUSTER5[k - 1]} />
            <text x={16} y={y(k) + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill={CLUSTER5_FG[k - 1]}>{k}</text>
          </g>
        ))}
        {path.slice(1).map((s) =>
          s.status === 'missing' ? null : (
            <line key={s.y} x1={x(s.i - 1)} y1={y(s.prevG)} x2={x(s.i)} y2={y(s.g)} stroke="var(--ink2)" strokeWidth="3" strokeOpacity="0.6" strokeLinecap="round" />
          ),
        )}
        {path.map((s) => (
          <g key={s.y} className="plot-hit" tabIndex={0} role="button" aria-label={`ปี ${s.y} ${groupText(yearly, s.g)}${s.status ? ` ${LOOK[s.status].word}` : ''}`} {...tip.bind(s.i)}>
            <rect x={x(s.i) - step / 2} y={0} width={step} height={H} fill="transparent" />
            {s.g != null && (
              <>
                <circle cx={x(s.i)} cy={y(s.g)} r={tip.activeKey === s.i ? 14 : 12} fill={CLUSTER5[s.g - 1]} stroke="var(--surface)" strokeWidth="2.5" />
                <text x={x(s.i)} y={y(s.g) + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill={CLUSTER5_FG[s.g - 1]}>{s.g}</text>
              </>
            )}
            <text x={x(s.i)} y={H - 8} textAnchor="middle" fontSize="12" fontWeight={tip.activeKey === s.i ? 700 : 500} fill="var(--ink2)">{s.y}</text>
          </g>
        ))}
      </svg>
      {tip.node}
    </div>
  )
}

// ประวัติการอยู่กลุ่มของจังหวัด: สรุป กราฟ และตารางคู่กลุ่มทีละปี
export function GroupHistory({ yearly, name }) {
  const path = pathOf(yearly.provinces[name].cluster, YEARS)
  const moves = path.slice(1)
  const latest = moves.at(-1)
  const n = (s) => moves.filter((m) => m.status === s).length
  return (
    <>
      <p className="move-headline">
        ปี {latest.y} เทียบปี {latest.prevY} <Verdict status={latest.status} />
      </p>
      {latest.status !== 'missing' && (
        <p className="small">
          กลุ่ม {latest.prevG} → {latest.g}: {MOVE_WORDS[latest.status]}{moveLevels(latest) > 0 && ` ${moveLevels(latest)} ระดับ`}
        </p>
      )}
      <p className="muted small">
        {moves.length} ช่วงปีที่เทียบได้: <b style={{ color: DELTA.better }}>ดีขึ้น {n('up')}</b> · <b style={{ color: DELTA.worse }}>แย่ลง {n('down')}</b> · อยู่กลุ่มเดิม {n('same')}
        {n('missing') > 0 && ` · ไม่มีข้อมูล ${n('missing')}`}
      </p>
      <GroupLine yearly={yearly} name={name} path={path} />
      <div className="axis-hint small"><span>บน = กลุ่ม 1 (ลำดับดีที่สุด)</span><span>ล่าง = กลุ่ม 5</span></div>
      <div className="table-scroll">
        <table className="data-table move-table">
          <thead>
            <tr><th>ปี</th><th>อยู่กลุ่ม</th><th>เปลี่ยนจากปีก่อน</th><th>ผล</th></tr>
          </thead>
          <tbody>
            {[...path].reverse().map((p) => (
              <tr key={p.y}>
                <td>{p.y}</td>
                <td>{p.g == null ? <span className="muted">ไม่มีข้อมูล</span> : <><GroupChip g={p.g}>กลุ่ม {p.g}</GroupChip> <span className="muted">{yearly.cluster_names[p.g]}</span></>}</td>
                <td>
                  {p.status == null ? <span className="muted">ปีแรกของข้อมูล</span>
                    : p.status === 'missing' ? <span className="muted">ไม่มีข้อมูล</span>
                    : p.status === 'same' ? <span className="muted">อยู่กลุ่มเดิม</span>
                    : <>กลุ่ม {p.prevG} → กลุ่ม {p.g}</>}
                </td>
                <td>{p.status == null ? <span className="muted">–</span> : <Verdict status={p.status} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
