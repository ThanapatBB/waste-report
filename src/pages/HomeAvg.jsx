// หน้าภาพรวมโหมดเฉลี่ย 7 ปี (?year=avg) เปิดใช้เมื่อ SHOW_AVG = true ใน lib/features.js
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../lib/usePageTitle'
import { useData } from '../lib/DataContext'
import { useSelection } from '../lib/SelectionContext'
import { YEARS } from '../lib/data'
import { BACKLOG_LEVEL, BACKLOG_LEVEL_NAMES, DELTA, FLOW, GROUP4, REC_LEVEL, REC_LEVEL_NAMES, SERIES } from '../lib/colors'
import { fmtDays, fmtPct, fmtTon } from '../lib/format'
import { backlogName, provinceSnapshot, recName } from '../lib/model'
import { Badge, Card, Header, Tabs, TwoColumn } from '../components/Layout'
import { BarChartV, Donut, KpiCard, RankBars, SeriesLegend, StackedBar100 } from '../components/charts'
import ThailandMap from '../components/ThailandMap'
import MapInfoCard from '../components/MapInfoCard'
import Select from '../components/Select'

const YEAR_OPTIONS = [{ value: 'avg', label: 'เฉลี่ย 7 ปี' }, ...YEARS.map((y) => ({ value: y, label: String(y) }))]
const TAB_LABELS = { dis: 'การกำจัด', rec: 'รีไซเคิล', bl: 'ขยะตกค้าง' }

export default function HomeAvg() {
  const data = useData()
  const { yearly, avg4, names } = data
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab')
  const tab = Object.hasOwn(TAB_LABELS, tabParam ?? '') ? tabParam : 'dis'
  const { province, setProvince } = useSelection()
  const fromUrl = params.get('p')
  const selected = fromUrl != null ? (yearly.provinces[fromUrl] ? fromUrl : '') : province
  usePageTitle('ภาพรวม')
  useEffect(() => {
    if (fromUrl && yearly.provinces[fromUrl]) setProvince(fromUrl)
  }, [fromUrl, setProvince, yearly])

  const update = useCallback(
    (patch) => {
      if ('p' in patch) setProvince(patch.p)
      const next = new URLSearchParams(params)
      Object.entries(patch).forEach(([k, v]) => (v == null || v === '' ? next.delete(k) : next.set(k, v)))
      setParams(next, { replace: true })
    },
    [params, setParams, setProvince],
  )

  const snaps = useMemo(
    () => Object.fromEntries(names.map((n) => [n, provinceSnapshot(data, n, 'avg')])),
    [data, names],
  )
  const nat = yearly.national.avg

  // ระบายสี + สัญลักษณ์ตามแท็บ
  const scheme = useMemo(() => {
    const count = (key, k) => names.filter((n) => snaps[n][key] === k).length
    const levels = (key, colors, labels) => ({
      key: (s) => s[key],
      color: (s) => colors[s[key] - 1],
      legend: labels.map((label, i) => ({ key: i + 1, color: colors[i], label, count: count(key, i + 1) })),
    })
    if (tab === 'rec') return levels('rec_level', REC_LEVEL, REC_LEVEL_NAMES)
    if (tab === 'bl') return levels('backlog_level', BACKLOG_LEVEL, BACKLOG_LEVEL_NAMES)
    return {
      key: (s) => s.group4,
      color: (s) => GROUP4[s.group4 - 1],
      legend: Object.entries(avg4.group_names).map(([g, l]) => ({ key: +g, color: GROUP4[g - 1], label: `กลุ่ม ${g} ${l}`, count: count('group4', +g) })),
    }
  }, [tab, names, snaps, avg4])

  const [focusState, setFocusState] = useState({ scope: '', key: null })
  const focus = focusState.scope === tab ? focusState.key : null
  const setFocus = (key) => setFocusState({ scope: tab, key })
  const pickGroup = (g) => {
    // การ์ดกลุ่มใช้สีแท็บการกำจัด ถ้าอยู่แท็บอื่นสลับมาก่อน, กดซ้ำเพื่อยกเลิก
    const off = tab === 'dis' && focus === g
    if (tab !== 'dis' || (!off && selected)) update({ tab: 'dis', ...(off ? {} : { p: null }) })
    setFocusState({ scope: 'dis', key: off ? null : g })
    document.querySelector('.map-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const colorOf = useCallback((n) => snaps[n] && scheme.color(snaps[n]), [snaps, scheme])
  const keyOf = useCallback((n) => snaps[n] && scheme.key(snaps[n]), [snaps, scheme])

  // KPI ตามแท็บ: ค่าทั้งประเทศ + จำนวนจังหวัดที่แย่กว่าค่าประเทศ (คิดจาก raw_yearly)
  const natPct = (k) => (nat[k] / nat.waste_tpd) * 100
  const natDays = nat.backlog_t / nat.waste_tpd
  const countAvg = (fn) => `${names.filter((n) => fn(avg4.provinces[n])).length} จังหวัด`
  const kpis = {
    dis: [
      { label: '% กำจัดไม่ถูกต้อง', value: fmtPct(natPct('improper_tpd')), sub: `${fmtTon(nat.improper_tpd)} ตัน/วัน`, color: DELTA.improper },
      { label: 'จังหวัดกำจัดไม่ถูกต้องสูงกว่าค่าประเทศ', value: countAvg((a) => a.improper_pct > natPct('improper_tpd')), sub: `ค่าประเทศ ${fmtPct(natPct('improper_tpd'))}` },
    ],
    rec: [
      { label: '% นำกลับมาใช้', value: fmtPct(natPct('recycle_tpd')), sub: `${fmtTon(nat.recycle_tpd)} ตัน/วัน`, color: SERIES.recycle },
      { label: 'จังหวัดรีไซเคิลต่ำกว่าค่าประเทศ', value: countAvg((a) => a.recycle_pct < natPct('recycle_tpd')), sub: `ค่าประเทศ ${fmtPct(natPct('recycle_tpd'))}` },
    ],
    bl: [
      { label: 'ขยะตกค้าง (เฉลี่ยต่อปี)', value: `${(nat.backlog_t / 1e6).toFixed(1)} ล้านตัน`, sub: `≈ ${fmtDays(natDays)} เท่าของขยะเกิดขึ้นต่อวัน`, color: BACKLOG_LEVEL[2] },
      { label: 'จังหวัดตกค้างมากกว่าค่าประเทศ', value: countAvg((a) => a.backlog_days > natDays), sub: `ค่าประเทศ ${fmtDays(natDays)} เท่า` },
    ],
  }[tab]

  // ขยะกำจัดไม่ถูกต้องแยกตามกลุ่มเฉลี่ย 4 กลุ่ม (result_avg)
  const improperGroups = Object.entries(avg4.group_names).map(([g, name]) => ({
    label: name,
    color: GROUP4[g - 1],
    value: names
      .filter((n) => avg4.provinces[n].group === +g)
      .reduce((a, n) => a + (avg4.provinces[n].waste_tpd * avg4.provinces[n].improper_pct) / 100, 0),
  }))
  const improperTotal = improperGroups.reduce((a, g) => a + g.value, 0)
  const sel = selected && snaps[selected]

  const left = (
    <>
      <div className="grid-3">
        <KpiCard label="ขยะเกิดขึ้นทั้งประเทศ" value={`${fmtTon(nat.waste_tpd)} ตัน/วัน`} />
        {kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </div>
      <div className="grid-2">
        <Card title="ปริมาณขยะกำจัดไม่ถูกต้องแยกตามกลุ่ม">
          <BarChartV
            ariaLabel="ขยะกำจัดไม่ถูกต้องแยกตามกลุ่ม"
            items={improperGroups.map((g) => ({ ...g, text: `${fmtTon(g.value)} (${fmtPct((g.value / improperTotal) * 100)})` }))}
          />
          <p className="muted small">ตัน/วัน (% ของทั้งประเทศ) · แบ่งตามกลุ่มเฉลี่ย 4 กลุ่ม</p>
        </Card>
        <Card title={`แต่ละระดับมีกี่จังหวัด · ${TAB_LABELS[tab]}`}>
          <Donut
            ariaLabel="สัดส่วนจังหวัด"
            center={<><b>{names.length}</b><span>จังหวัด</span></>}
            items={scheme.legend.map((l) => ({ label: l.label, value: l.count, color: l.color }))}
          />
        </Card>
      </div>
      <Avg4Section tab={tab} focus={tab === 'dis' ? focus : null} onPick={pickGroup} />
    </>
  )

  const right = (
    <ThailandMap colorOf={colorOf} keyOf={keyOf} selected={selected} onSelect={(p) => update({ p })} legend={scheme.legend} legendTitle={TAB_LABELS[tab]} focus={focus} onFocusChange={setFocus}>
      {sel && (
        <MapInfoCard
          key={selected}
          name={selected}
          snap={sel}
          period="เฉลี่ย 7 ปี"
          badge={
            tab === 'rec' ? (
              <Badge color={REC_LEVEL[sel.rec_level - 1]}>ระดับรีไซเคิล · {recName(sel.rec_level)}</Badge>
            ) : tab === 'bl' ? (
              <Badge color={BACKLOG_LEVEL[sel.backlog_level - 1]}>ระดับขยะตกค้าง · {backlogName(sel.backlog_level)}</Badge>
            ) : (
              <Badge color={GROUP4[sel.group4 - 1]}>กลุ่ม {sel.group4} {avg4.group_names[sel.group4]} (เฉลี่ย 7 ปี)</Badge>
            )
          }
          onClose={() => update({ p: null })}
        />
      )}
    </ThailandMap>
  )

  const tabs = (
    <Tabs
      tabs={Object.entries(TAB_LABELS).map(([key, label]) => ({ key, label }))}
      value={tab}
      onChange={(t) => update({ tab: t })}
      extra={<Link className="tab-link" to="/clusters?year=avg">กลุ่มจังหวัด</Link>}
    />
  )

  return (
    <>
      <Header title="ขยะทั่วไทย ไปจบที่ไหน" subtitle="ส่องการกำจัด รีไซเคิล และขยะตกค้าง ปี 2562–2568">
        <Select label="เลือกปี" align="right" value="avg" onChange={(v) => update({ year: v })} options={YEAR_OPTIONS} />
      </Header>
      <TwoColumn top={tabs} left={left} right={right} />
    </>
  )
}

// 10 จังหวัดที่ต้องปรับปรุงตามแท็บ (ค่าเฉลี่ย 7 ปีจาก raw_yearly), dir = -1 มากไปน้อย / 1 น้อยไปมาก
// max = null ให้แท่งยาวเทียบอันดับ 1 (อัตราส่วนตกค้างบางจังหวัดหลักพัน)
const TOP10 = {
  dis: { title: '10 จังหวัดกำจัดขยะผิดวิธีมากที่สุด', key: 'improper_pct', dir: -1, max: 100, fmt: fmtPct },
  rec: { title: '10 จังหวัดรีไซเคิลน้อยที่สุด', key: 'recycle_pct', dir: 1, max: 100, fmt: fmtPct },
  bl: { title: '10 จังหวัดตกค้างต่อขยะรายวันสูงสุด', key: 'backlog_days', dir: -1, max: null, fmt: (v) => `${fmtDays(v)} เท่า` },
}

function Avg4Section({ tab, focus, onPick }) {
  const { avg4, names } = useData()
  const groups = Object.entries(avg4.group_names).map(([g, name]) => {
    const list = names.filter((n) => avg4.provinces[n].group === +g)
    const mean = (k) => list.reduce((a, n) => a + avg4.provinces[n][k], 0) / list.length
    const sumW = list.reduce((a, n) => a + avg4.provinces[n].waste_tpd, 0)
    const share = (k) => list.reduce((a, n) => a + (avg4.provinces[n][k] * avg4.provinces[n].waste_tpd) / 100, 0) / sumW * 100
    return { g: +g, name, count: list.length, improper: mean('improper_pct'), flow: { proper: share('proper_pct'), recycle: share('recycle_pct'), improper: share('improper_pct') } }
  })
  const top = TOP10[tab]
  const val = (n) => avg4.provinces[n][top.key]
  const top10 = [...names].sort((a, b) => (val(a) - val(b)) * top.dir).slice(0, 10)

  return (
    <>
      <div className="section-head">
        <h2>4 กลุ่มจังหวัด ต่างกันแค่ไหน (เฉลี่ย 7 ปี)</h2>
        <span className="muted small">กดการ์ดเพื่อเน้นกลุ่มบนแผนที่</span>
      </div>
      <div className="grid-4">
        {groups.map((g) => (
          <button
            key={g.g}
            type="button"
            className="card group-card"
            aria-pressed={focus === g.g}
            title={focus === g.g ? 'กดอีกครั้งเพื่อยกเลิกการเน้น' : 'เน้นกลุ่มนี้บนแผนที่'}
            style={{ borderTop: `6px solid ${GROUP4[g.g - 1]}`, '--group': GROUP4[g.g - 1] }}
            onClick={() => onPick(g.g)}
          >
            <div className="group-name">{g.name}</div>
            <div className="kpi-value">{g.count} <small>จังหวัด</small></div>
            <div className="muted small">% ทิ้งขยะผิดวิธี {fmtPct(g.improper)}</div>
          </button>
        ))}
      </div>
      <div className="grid-2">
        <Card title={top.title}>
          <RankBars
            ariaLabel={top.title}
            max={top.max ?? val(top10[0])}
            items={top10.map((n) => ({ label: n, value: val(n), color: GROUP4[avg4.provinces[n].group - 1], text: top.fmt(val(n)) }))}
          />
          <p className="muted small">ค่าเฉลี่ย 7 ปี · สีแท่ง = กลุ่มการกำจัด</p>
        </Card>
        <Card title="แต่ละกลุ่ม ขยะไปจบที่ไหน" className="fill-card">
          <SeriesLegend items={[{ name: 'กำจัดถูก', color: FLOW.proper }, { name: 'รีไซเคิล', color: FLOW.recycle }, { name: 'กำจัดผิด', color: FLOW.improper }]} />
          <StackedBar100
            height={null}
            ariaLabel="สัดส่วนขยะแต่ละกลุ่ม"
            columns={groups.map((g) => ({
              label: g.name,
              parts: [
                { name: 'กำจัดถูก', value: g.flow.proper, color: FLOW.proper },
                { name: 'รีไซเคิล', value: g.flow.recycle, color: FLOW.recycle },
                { name: 'กำจัดผิด', value: g.flow.improper, color: FLOW.improper },
              ],
            }))}
          />
        </Card>
      </div>
    </>
  )
}
