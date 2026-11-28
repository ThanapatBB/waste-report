import { useState } from 'react'
import { useWidth } from '../lib/hooks'
import { fmtSigned } from '../lib/format'
import { useTooltip } from './Tooltip'

const has = (v) => v != null && Number.isFinite(v)

// เส้นแกนตั้งช่วงกลมๆ จาก 0 ถึงค่าสูงสุด
function ticksFor(max, fixedMax) {
  if (fixedMax) return [0, 0.25, 0.5, 0.75, 1].map((f) => f * fixedMax)
  const raw = (max || 1) / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)
  const count = Math.max(1, Math.ceil((max || 1) / step))
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}

// จุดที่ไม่มีข้อมูลทำให้เส้นขาดช่วง ไม่ลากเป็นศูนย์
function linePath(values, x, y) {
  let pen = 'M'
  return values
    .map((v, i) => {
      if (!has(v)) {
        pen = 'M'
        return ''
      }
      const part = `${pen}${x(i)},${y(v)}`
      pen = 'L'
      return part
    })
    .join(' ')
}

/**
 * กราฟเส้นรายปี: series = [{ key, name, color, values }]
 * toggle = กดชื่อเส้นเพื่อเปิด/ปิด · selected = ปีที่เลือก (เน้นแกนตั้ง)
 * format = ค่าใน tooltip, formatDiff = ความต่างจากปีก่อน, formatTick = ตัวเลขบนแกน
 * renderTip(i) = แทนเนื้อหา tooltip ทั้งกล่อง
 */
export default function TrendLines({
  years, series, ariaLabel, selected, toggle = false, fixedMax, height = 260,
  format = (v) => `${v.toFixed(1)}%`,
  formatDiff = (d) => `${fmtSigned(d)} pp`,
  formatTick = (v) => `${v}%`,
  renderTip,
}) {
  const [hidden, setHidden] = useState([])
  const [ref, W] = useWidth()
  const shown = series.filter((s) => !hidden.includes(s.key))
  const ticks = ticksFor(Math.max(0, ...shown.flatMap((s) => s.values.filter(has))), fixedMax)
  const max = ticks.at(-1)
  const labelW = Math.max(...ticks.map((t) => String(formatTick(t)).length)) * 7 + 12
  const pad = { l: labelW, r: 8, t: 12, b: 28 }
  const inset = 20
  const step = (W - pad.l - pad.r - inset * 2) / Math.max(1, years.length - 1)
  const x = (i) => pad.l + inset + i * step
  const y = (v) => pad.t + (1 - v / max) * (height - pad.t - pad.b)
  // ช่องของแต่ละปี (แถบเน้นและพื้นที่กด) ไม่ให้ล้นขอบกราฟ
  const band = (i) => {
    const from = Math.max(pad.l, x(i) - step / 2)
    return { x: from, width: Math.max(0, Math.min(W - pad.r, x(i) + step / 2) - from) }
  }

  const tip = useTooltip(
    renderTip ??
      ((i) => (
        <>
          <b>ปี {years[i]}</b>
          <div className="tip-sub">{i ? `ความต่างเทียบปี ${years[i - 1]}` : 'ปีแรกของข้อมูล ไม่มีปีก่อนให้เทียบ'}</div>
          {shown.map((s) => {
            const v = s.values[i]
            const prev = i ? s.values[i - 1] : null
            return (
              <div key={s.key} className="tip-row">
                <span><span className="swatch" style={{ background: s.color }} />{s.name}</span>
                <b>{has(v) ? format(v) : 'ไม่มีข้อมูล'}</b>
                {i > 0 && <span className="tip-diff">{has(v) && has(prev) ? formatDiff(v - prev) : 'เทียบไม่ได้'}</span>}
              </div>
            )
          })}
        </>
      )),
  )
  const active = tip.activeKey
  const selIndex = years.indexOf(selected)

  return (
    <div>
      <div className="series-legend">
        {series.map((s) =>
          toggle ? (
            <button
              key={s.key}
              type="button"
              className="legend-chip"
              aria-pressed={!hidden.includes(s.key)}
              title={hidden.includes(s.key) ? 'กดเพื่อแสดงเส้นนี้' : 'กดเพื่อซ่อนเส้นนี้'}
              onClick={() => setHidden((h) => (h.includes(s.key) ? h.filter((k) => k !== s.key) : [...h, s.key]))}
            >
              <span className="swatch" style={{ background: s.color }} />{s.name}
            </button>
          ) : (
            <span key={s.key}><span className="swatch" style={{ background: s.color }} />{s.name}</span>
          ),
        )}
      </div>
      <div ref={ref} className="plot">
        <svg width={W} height={height} role="group" aria-label={ariaLabel}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--ink2)">{formatTick(t)}</text>
            </g>
          ))}
          {selIndex >= 0 && <rect {...band(selIndex)} y={pad.t} height={height - pad.t - pad.b} className="plot-selected" />}
          {active != null && <line x1={x(active)} x2={x(active)} y1={pad.t} y2={height - pad.b} className="plot-cursor" />}
          {shown.map((s) => (
            <g key={s.key}>
              <path d={linePath(s.values, x, y)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
              {s.values.map((v, i) => has(v) && <circle key={years[i]} cx={x(i)} cy={y(v)} r={active === i ? 6 : 4} fill={s.color} stroke="var(--surface)" strokeWidth="1.5" />)}
            </g>
          ))}
          {years.map((yr, i) => (
            <g
              key={yr}
              className="plot-hit"
              tabIndex={0}
              role="button"
              aria-label={`ปี ${yr}: ${shown.map((s) => `${s.name} ${has(s.values[i]) ? format(s.values[i]) : 'ไม่มีข้อมูล'}`).join(', ')}`}
              {...tip.bind(i)}
            >
              <rect {...band(i)} y={0} height={height} fill="transparent" />
              <text x={x(i)} y={height - 8} textAnchor="middle" fontSize="12" fontWeight={yr === selected || active === i ? 700 : 500} fill={yr === selected || active === i ? 'var(--ink)' : 'var(--ink2)'}>{yr}</text>
            </g>
          ))}
        </svg>
      </div>
      {tip.node}
    </div>
  )
}
