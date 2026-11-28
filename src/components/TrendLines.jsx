import { useId, useState } from 'react'
import { useWidth } from '../lib/hooks'
import { fmtSigned } from '../lib/format'
import { customTicks, fitTicks, fullTicks } from '../lib/scale'
import { useTooltip } from './Tooltip'

const has = (v) => v != null && Number.isFinite(v)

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

// ตัวเลือกสเกลแกน Y: พอดีกับข้อมูล / เต็มช่วง / กำหนดช่วงเอง
// ticks = ขีดตามโหมดที่เลือก, controls = ปุ่มและช่องกรอกที่วางเหนือกราฟ
function useYScale({ enabled, values, fixedMax, formatTick }) {
  const [mode, setMode] = useState('fit')
  const [range, setRange] = useState({ from: '', to: '' })
  if (!enabled) return { ticks: fullTicks(values, fixedMax), controls: null }

  const limit = fixedMax ?? Infinity
  const fit = fitTicks(values, limit)
  const custom = mode === 'custom' ? customTicks(range.from, range.to, limit) : null
  // ช่วงที่กรอกยังใช้ไม่ได้ แสดงแบบพอดีกับข้อมูลไปก่อน
  const ticks = mode === 'full' ? fullTicks(values, fixedMax) : (custom ?? fit)
  const lo = ticks[0]
  const hi = ticks.at(-1)
  const outside = values.filter((v) => v < lo || v > hi).length

  const openCustom = () => {
    // เริ่มจากช่วงที่กำลังเห็นอยู่ ผู้ใช้ปรับต่อได้เลย
    if (range.from === '' && range.to === '') setRange({ from: String(lo), to: String(hi) })
    setMode('custom')
  }
  const button = (key, label, onClick, extra) => (
    <button type="button" aria-pressed={mode === key} onClick={onClick} {...extra}>{label}</button>
  )
  const input = (key, label) => (
    <label>
      {label}
      <input type="number" inputMode="decimal" min="0" max={fixedMax} step="any" value={range[key]} onChange={(e) => setRange({ ...range, [key]: e.target.value })} />
    </label>
  )

  const controls = (
    <>
      <div className="scale-controls" role="group" aria-label="สเกลแกน Y">
        <b>สเกลแกน Y</b>
        {button('fit', 'พอดีกับข้อมูล', () => setMode('fit'))}
        {button('full', 'เต็มช่วง', () => setMode('full'))}
        {button('custom', <><span aria-hidden>{mode === 'custom' ? '▼' : '▶'} </span>กำหนดช่วงเอง</>, openCustom, { 'aria-expanded': mode === 'custom' })}
      </div>
      {mode === 'custom' && (
        <div className="scale-range">
          {input('from', 'ต่ำสุด')}
          {input('to', 'สูงสุด')}
          {!custom && <span className="small" role="alert">กรอกค่าต่ำสุดให้น้อยกว่าสูงสุด{fixedMax ? ` ในช่วง 0–${fixedMax}` : ''} ตอนนี้แสดงแบบพอดีกับข้อมูล</span>}
        </div>
      )}
      <p className="muted small scale-note" aria-live="polite">
        ช่วงแกน Y {lo}–{formatTick(hi)}
        {lo > 0 && ' (ไม่ได้เริ่มจาก 0)'}
        {outside > 0 && ` · มี ${outside} จุดอยู่นอกช่วง`}
      </p>
    </>
  )
  return { ticks, controls }
}

/**
 * กราฟเส้นรายปี: series = [{ key, name, color, values }]
 * toggle = กดชื่อเส้นเพื่อเปิด/ปิด · selected = ปีที่เลือก (เน้นแกนตั้ง)
 * scale = มีตัวเลือกสเกลแกน Y (เริ่มที่พอดีกับข้อมูล) · fixedMax = ขอบบนของแกนแบบเต็มช่วง
 * format = ค่าใน tooltip, formatDiff = ความต่างจากปีก่อน, formatTick = ตัวเลขบนแกน
 * renderTip(i) = แทนเนื้อหา tooltip ทั้งกล่อง
 */
export default function TrendLines({
  years, series, ariaLabel, selected, toggle = false, scale = false, fixedMax, height = 260,
  format = (v) => `${v.toFixed(1)}%`,
  formatDiff = (d) => `${fmtSigned(d)} pp`,
  formatTick = (v) => `${v}%`,
  renderTip,
}) {
  const [hidden, setHidden] = useState([])
  const [ref, W] = useWidth()
  const clipId = `plot-${useId().replace(/\W/g, '')}`
  const shown = series.filter((s) => !hidden.includes(s.key))
  const { ticks, controls } = useYScale({ enabled: scale, values: shown.flatMap((s) => s.values.filter(has)), fixedMax, formatTick })
  const min = ticks[0]
  const max = ticks.at(-1)
  const labelW = Math.max(...ticks.map((t) => String(formatTick(t)).length)) * 8 + 12
  const pad = { l: labelW, r: 8, t: 12, b: 28 }
  const inset = 20
  const step = (W - pad.l - pad.r - inset * 2) / Math.max(1, years.length - 1)
  const x = (i) => pad.l + inset + i * step
  const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (height - pad.t - pad.b)
  const inRange = (v) => has(v) && v >= min && v <= max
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
      {controls}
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
          {/* เส้นที่เกินช่วงแกนที่กำหนดเองถูกตัดที่ขอบ (เผื่อ 2px ไม่ให้เส้นตรงขอบบางลง) */}
          <clipPath id={clipId}>
            <rect x={pad.l} y={pad.t - 2} width={Math.max(0, W - pad.l - pad.r)} height={height - pad.t - pad.b + 4} />
          </clipPath>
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
              <path d={linePath(s.values, x, y)} clipPath={`url(#${clipId})`} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
              {s.values.map((v, i) => inRange(v) && <circle key={years[i]} cx={x(i)} cy={y(v)} r={active === i ? 6 : 4} fill={s.color} stroke="var(--surface)" strokeWidth="1.5" />)}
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
