import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../lib/usePageTitle'
import { useData } from '../lib/DataContext'
import { useSelection } from '../lib/SelectionContext'
import { SHOW_AVG } from '../lib/features'
import { YEARS } from '../lib/data'
import { BACKLOG_LEVEL, BACKLOG_LEVEL_NAMES, CLUSTER5, DELTA, REC_LEVEL, REC_LEVEL_NAMES, SERIES } from '../lib/colors'
import { fmtDays, fmtPct, fmtTon } from '../lib/format'
import { backlogName, clusterColor, provinceSnapshot, recName } from '../lib/model'
import { countMoves, MOVE_KEYS, MOVE_NOTE, MOVE_WORDS, pathOf, sortMoves } from '../lib/moves'
import { useMediaQuery } from '../lib/hooks'
import { Badge, Card, Header, Tabs, TwoColumn } from '../components/Layout'
import { TipBars } from '../components/charts'
import TrendLines from '../components/TrendLines'
import { CountChart, GroupChip, MoveMatrix } from '../components/GroupMoves'
import ThailandMap from '../components/ThailandMap'
import MapInfoCard from '../components/MapInfoCard'
import Select from '../components/Select'
import HomeAvg from './HomeAvg'

const LATEST = YEARS.at(-1)
const YEAR_OPTIONS = [...(SHOW_AVG ? [{ value: 'avg', label: 'เฉลี่ย 7 ปี' }] : []), ...YEARS.map((y) => ({ value: y, label: String(y) }))]
// ชั้นข้อมูลบนแผนที่ (?tab= ในลิงก์เดิมยังใช้ได้)
const LAYERS = { dis: 'กลุ่มจังหวัด', rec: 'รีไซเคิล', bl: 'ขยะตกค้าง' }
// ปุ่มลัดไปแต่ละส่วนของหน้า ตามลำดับเนื้อหา
const SECTIONS = [
  ['groups', 'กลุ่มจังหวัด'],
  ['situation', 'สถานการณ์ขยะ'],
  ['trend', 'แนวโน้มย้อนหลัง'],
  ['moves', 'การย้ายกลุ่ม'],
]
const share = (part, whole) => (whole ? (part / whole) * 100 : null)
const byThai = (a, b) => a.localeCompare(b, 'th')
const STATUS_ICONS = { up: '▲', down: '▼', same: '●' }
const SORT_OPTIONS = [
  { value: 'priority', label: 'แย่ลงก่อน → ดีขึ้น → อยู่กลุ่มเดิม' },
  { value: 'name', label: 'ชื่อจังหวัด ก–ฮ' },
]

export default function Home() {
  const [params] = useSearchParams()
  // โหมดเฉลี่ย 7 ปี (ปิดอยู่ด้วย SHOW_AVG) ใช้หน้าตาแยกต่างหาก
  return SHOW_AVG && params.get('year') === 'avg' ? <HomeAvg /> : <Overview />
}

function Overview() {
  const data = useData()
  const { yearly, names } = data
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  // ปีในลิงก์ที่ไม่มีข้อมูล (เช่น 2570) ใช้ปีล่าสุดแทน
  const year = YEARS.includes(Number(params.get('year'))) ? Number(params.get('year')) : LATEST
  const tabParam = params.get('tab')
  const layer = Object.hasOwn(LAYERS, tabParam ?? '') ? tabParam : 'dis'
  const { province, setProvince } = useSelection()
  // ลิงก์ที่มี ?p= ใช้ค่านั้น ไม่มีก็ใช้จังหวัดที่เลือกค้างไว้จากหน้าอื่น (ชื่อที่ไม่มีในข้อมูลไม่นับ)
  const fromUrl = params.get('p')
  const selected = fromUrl != null ? (yearly.provinces[fromUrl] ? fromUrl : '') : province
  const narrow = useMediaQuery('(max-width: 1219px)')
  usePageTitle('ภาพรวม')
  // จำจังหวัดจากลิงก์ เฉพาะตอนที่ ?p= เปลี่ยน (ไม่ผูกกับ province เพื่อไม่ให้ปุ่มปิดถูกเลือกกลับ)
  useEffect(() => {
    if (fromUrl && yearly.provinces[fromUrl]) setProvince(fromUrl)
  }, [fromUrl, setProvince, yearly])

  // เปลี่ยนตัวเลือกแล้วคง #ส่วน ใน URL ไว้ (hash ไม่เปลี่ยน หน้าไม่เลื่อน)
  const update = (patch) => {
    if ('p' in patch) setProvince(patch.p)
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => (v == null || v === '' ? next.delete(k) : next.set(k, v)))
    navigate({ search: `?${next}`, hash: location.hash }, { replace: true })
  }

  const snaps = useMemo(
    () => Object.fromEntries(names.map((n) => [n, provinceSnapshot(data, n, year)])),
    [data, names, year],
  )

  // ระบายสี + สัญลักษณ์ตามชั้นข้อมูล
  const scheme = useMemo(() => {
    const count = (key, k) => names.filter((n) => snaps[n][key] === k).length
    const levels = (key, colors, labels) => ({
      key: (s) => s[key],
      color: (s) => colors[s[key] - 1],
      legend: labels.map((label, i) => ({ key: i + 1, color: colors[i], label, count: count(key, i + 1) })),
    })
    if (layer === 'rec') return levels('rec_level', REC_LEVEL, REC_LEVEL_NAMES)
    if (layer === 'bl') return levels('backlog_level', BACKLOG_LEVEL, BACKLOG_LEVEL_NAMES)
    return {
      key: (s) => s.cluster,
      color: (s) => CLUSTER5[s.cluster - 1],
      legend: yearly.cluster_ids.map((c) => ({ key: c, color: CLUSTER5[c - 1], label: `กลุ่ม ${c} ${yearly.cluster_names[c]}`, count: count('cluster', c) })),
    }
  }, [layer, names, snaps, yearly])

  // กลุ่มที่เน้นบนแผนที่ ผูกกับชั้นข้อมูล+ปี เปลี่ยนแล้วล้างเอง
  const [focusState, setFocusState] = useState({ scope: '', key: null })
  const scope = `${layer}|${year}`
  const focus = focusState.scope === scope ? focusState.key : null
  const setFocus = (key) => setFocusState({ scope, key })
  const pickGroup = (g) => {
    // กดซ้ำเพื่อยกเลิก · จังหวัดที่เลือกอยู่จะทำให้จังหวัดอื่นจางหมด จึงล้างการเลือกเพื่อให้เห็นทั้งกลุ่ม
    const off = layer === 'dis' && focus === g
    if (layer !== 'dis' || (!off && selected)) update({ tab: 'dis', ...(off ? {} : { p: null }) })
    setFocusState({ scope: `dis|${year}`, key: off ? null : g })
    document.querySelector('.map-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const colorOf = useCallback((n) => snaps[n] && scheme.color(snaps[n]), [snaps, scheme])
  const keyOf = useCallback((n) => snaps[n] && scheme.key(snaps[n]), [snaps, scheme])
  const sel = selected && snaps[selected]
  const selBadge = sel && (
    layer === 'rec' ? (
      <Badge color={REC_LEVEL[sel.rec_level - 1]}>ระดับรีไซเคิล · {recName(sel.rec_level) ?? 'ไม่มีข้อมูล'}</Badge>
    ) : layer === 'bl' ? (
      <Badge color={BACKLOG_LEVEL[sel.backlog_level - 1]}>ระดับขยะตกค้าง · {backlogName(sel.backlog_level) ?? 'ไม่มีข้อมูล'}</Badge>
    ) : sel.cluster == null ? (
      <Badge color="var(--ink2)">ไม่มีข้อมูลกลุ่ม</Badge>
    ) : (
      <Badge color={clusterColor(sel.cluster)}>กลุ่ม {sel.cluster} {yearly.cluster_names[sel.cluster]}</Badge>
    )
  )

  const map = (
    <div className="map-stack">
      <div className="map-layers">
        <span className="small muted">สีแผนที่ · ปี {year}</span>
        <Tabs tabs={Object.entries(LAYERS).map(([key, label]) => ({ key, label }))} value={layer} onChange={(t) => update({ tab: t })} />
      </div>
      <ThailandMap
        colorOf={colorOf}
        keyOf={keyOf}
        selected={selected}
        onSelect={(p) => update({ p })}
        legend={scheme.legend}
        legendTitle={LAYERS[layer]}
        focus={focus}
        onFocusChange={setFocus}
      >
        {sel && (
          // key ทำให้การ์ดเด้งขึ้นใหม่เมื่อเปลี่ยนจังหวัด
          <MapInfoCard key={selected} name={selected} snap={sel} period={`ปี ${year}`} badge={selBadge} onClose={() => update({ p: null })} />
        )}
      </ThailandMap>
    </div>
  )

  return (
    <>
      <Header title="ขยะทั่วไทย" subtitle="ส่องการกำจัด รีไซเคิล และขยะตกค้าง ปี 2562–2568">
        <Select label="เลือกปี" align="right" value={year} onChange={(v) => update({ year: v })} options={YEAR_OPTIONS} />
      </Header>
      <TwoColumn
        top={
          <nav className="jump-nav" aria-label="ไปยังส่วนของหน้า">
            {SECTIONS.map(([id, label]) => (
              <Link key={id} to={{ search: location.search, hash: `#${id}` }} replace aria-current={location.hash === `#${id}` ? 'location' : undefined}>
                {label}
              </Link>
            ))}
          </nav>
        }
        left={
          <>
            <GroupsSection year={year} focus={layer === 'dis' ? focus : null} onPick={pickGroup} />
            {/* จอแคบ: แผนที่อยู่ติดกับการ์ดกลุ่ม ไม่ไปอยู่ท้ายหน้า */}
            {narrow && map}
            <SituationSection year={year} snaps={snaps} />
            <TrendSection year={year} />
            <MovesSection year={year} params={params} update={update} />
          </>
        }
        right={narrow ? null : map}
      />
    </>
  )
}

// หัวข้อของแต่ละส่วน (id ใช้กับปุ่มลัดและลิงก์)
function Section({ id, title, note, children }) {
  return (
    <section id={id} className="page-section" aria-labelledby={`${id}-title`}>
      <div className="section-head">
        <h2 id={`${id}-title`}>{title}</h2>
        {note && <span className="muted small">{note}</span>}
      </div>
      {children}
    </section>
  )
}

// ---------- 1. กลุ่มจังหวัด ----------
function GroupsSection({ year, focus, onPick }) {
  const { yearly, names } = useData()
  const i = YEARS.indexOf(year)
  return (
    <Section id="groups" title={`กลุ่มจังหวัด ปี ${year}`} note="กดการ์ดเพื่อเน้นกลุ่มบนแผนที่">
      <div className="group-grid">
        {yearly.cluster_ids.map((c) => {
          const rows = names.filter((n) => yearly.provinces[n].cluster[i] === c).map((n) => yearly.provinces[n].rows[i])
          const pct = (k) => {
            const known = rows.filter((r) => r[k] != null && r.waste_generated_tpd != null)
            const sum = (key) => known.reduce((a, r) => a + r[key], 0)
            return fmtPct(share(sum(k), sum('waste_generated_tpd')))
          }
          return (
            <div key={c} className={`card group-pick${focus === c ? ' is-on' : ''}`} style={{ '--group': CLUSTER5[c - 1] }}>
              <button type="button" aria-pressed={focus === c} onClick={() => onPick(c)}>
                <GroupChip g={c}>กลุ่ม {c}</GroupChip>
                <span className="group-name">{yearly.cluster_names[c]}</span>
                <span className="kpi-value">{rows.length} <small>จังหวัด</small></span>
                {rows.length > 0 && (
                  <span className="group-stats small muted">
                    <span>นำกลับมาใช้ <b>{pct('waste_recycled_tpd')}</b></span>
                    <span>กำจัดถูกต้อง <b>{pct('waste_proper_tpd')}</b></span>
                    <span>กำจัดไม่ถูกต้อง <b>{pct('waste_improper_tpd')}</b></span>
                  </span>
                )}
              </button>
              <Link className="small" to={`/clusters?c=${c}&year=${year}`}>ดูรายละเอียดกลุ่ม →</Link>
            </div>
          )
        })}
      </div>
      <p className="muted small section-note">สัดส่วนคิดจากขยะเกิดขึ้นรวมของจังหวัดในกลุ่มนั้นของปี {year}</p>
    </Section>
  )
}

// ---------- 2. สถานการณ์ปีที่เลือก ----------
function Stat({ label, tpd, waste, color }) {
  return (
    <div className="stat-line">
      <span className="small"><span className="swatch" style={{ background: color }} />{label}</span>
      <b>{fmtPct(share(tpd, waste))}</b>
      <span className="muted small">{fmtTon(tpd)} ตัน/วัน</span>
    </div>
  )
}

function LevelCounts({ snaps, field, names: labels, colors }) {
  const list = Object.values(snaps)
  return (
    <ul className="level-counts small">
      {labels.map((label, k) => (
        <li key={label}>
          <span className="swatch" style={{ background: colors[k] }} />
          {label}
          <b>{list.filter((s) => s[field] === k + 1).length} จังหวัด</b>
        </li>
      ))}
    </ul>
  )
}

function SituationSection({ year, snaps }) {
  const { yearly, names } = useData()
  const i = YEARS.indexOf(year)
  const nat = yearly.national[year]

  // เรียงรหัสกลุ่มจากมากไปน้อย (5 → 1) ไม่ได้เรียงตามปริมาณ
  const bars = [...yearly.cluster_ids].reverse().map((c) => {
    const k = yearly.cluster_ids.indexOf(c)
    const value = nat.improper_by_cluster[k]
    const pct = share(value, nat.improper_tpd)
    const count = names.filter((n) => yearly.provinces[n].cluster[i] === c).length
    return {
      key: c,
      label: `กลุ่ม ${c}`,
      color: CLUSTER5[c - 1],
      value,
      text: `${fmtTon(value)} ตัน/วัน · ${fmtPct(pct)}`,
      tip: (
        <>
          <b>กลุ่ม {c} · ปี {year}</b>
          <div>{yearly.cluster_names[c]}</div>
          <div className="tip-row"><span>จำนวนจังหวัด</span><b>{count}</b></div>
          <div className="tip-row"><span>กำจัดไม่ถูกต้อง</span><b>{fmtTon(value)} ตัน/วัน</b></div>
          <div className="tip-row"><span>ของยอดกำจัดไม่ถูกต้องรวม</span><b>{fmtPct(pct)}</b></div>
        </>
      ),
    }
  })

  return (
    <Section id="situation" title={`สถานการณ์ขยะ ปี ${year}`}>
      <p className="reference-line">
        ขยะเกิดขึ้นทั้งประเทศ <b>{fmtTon(nat.waste_tpd)} ตัน/วัน</b>
        {nat.missing > 0 && <span className="muted small"> · {nat.missing} จังหวัดข้อมูลไม่ครบ ยอดรวมไม่รวมค่าที่ขาด</span>}
      </p>
      <div className="three-up">
        <Card title="การกำจัด">
          <Stat label="กำจัดถูกต้อง" tpd={nat.proper_tpd} waste={nat.waste_tpd} color={SERIES.proper} />
          <Stat label="กำจัดไม่ถูกต้อง" tpd={nat.improper_tpd} waste={nat.waste_tpd} color={SERIES.improper} />
          <p className="muted small">% ของขยะเกิดขึ้น</p>
        </Card>
        <Card title="การนำกลับมาใช้">
          <Stat label="นำกลับมาใช้" tpd={nat.recycle_tpd} waste={nat.waste_tpd} color={SERIES.recycle} />
          <p className="muted small">% ของขยะเกิดขึ้น · ระดับของจังหวัด</p>
          <LevelCounts snaps={snaps} field="rec_level" names={REC_LEVEL_NAMES} colors={REC_LEVEL} />
        </Card>
        <Card title="ขยะตกค้าง">
          <div className="stat-line">
            <span className="small">ปริมาณตกค้างสะสม (ตัน ไม่ใช่ตันต่อวัน)</span>
            <b>{fmtTon(nat.backlog_t)} <small>ตัน</small></b>
            <span className="muted small">
              เท่ากับ {fmtDays(nat.backlog_t / nat.waste_tpd)} เท่าของขยะเกิดขึ้นต่อวัน (อัตราส่วน ไม่ใช่จำนวนวันที่ค้างจริง)
            </span>
          </div>
          <LevelCounts snaps={snaps} field="backlog_level" names={BACKLOG_LEVEL_NAMES} colors={BACKLOG_LEVEL} />
        </Card>
      </div>
      <Card title="ปริมาณขยะกำจัดไม่ถูกต้องแยกตามกลุ่ม">
        <TipBars ariaLabel={`ปริมาณขยะกำจัดไม่ถูกต้องแยกตามกลุ่ม ปี ${year}`} items={bars} />
        <p className="muted small">ปี {year} · เรียงตามรหัสกลุ่ม 5 → 1 · % ของยอดกำจัดไม่ถูกต้องทั้งประเทศ</p>
      </Card>
    </Section>
  )
}

// ---------- 3. แนวโน้มย้อนหลัง ----------
function TrendSection({ year }) {
  const { yearly } = useData()
  const of = (k) => YEARS.map((y) => share(yearly.national[y][k], yearly.national[y].waste_tpd))
  return (
    <Section id="trend" title={`แนวโน้มย้อนหลัง ${YEARS[0]}–${LATEST}`} note={`แถบเน้น = ปี ${year}`}>
      <Card title="สัดส่วนการจัดการขยะทั้งประเทศ">
        <TrendLines
          toggle
          years={YEARS}
          selected={year}
          scale
          fixedMax={100}
          ariaLabel="สัดส่วนการจัดการขยะทั้งประเทศรายปี"
          series={[
            { key: 're', name: 'นำกลับมาใช้', color: SERIES.recycle, values: of('recycle_tpd') },
            { key: 'pr', name: 'กำจัดถูกต้อง', color: SERIES.proper, values: of('proper_tpd') },
            { key: 'im', name: 'กำจัดไม่ถูกต้อง', color: SERIES.improper, values: of('improper_tpd') },
          ]}
        />
        <p className="muted small">% ของขยะเกิดขึ้นรวมของปีเดียวกัน · กดชื่อเส้นเพื่อเปิด/ปิด · pp = จุดเปอร์เซ็นต์</p>
      </Card>
      <Card title="ขยะตกค้างทั้งประเทศ (ตัน)">
        <TrendLines
          years={YEARS}
          selected={year}
          ariaLabel="ขยะตกค้างทั้งประเทศรายปี หน่วยตัน"
          series={[{ key: 'bl', name: 'ขยะตกค้าง', color: BACKLOG_LEVEL[2], values: YEARS.map((y) => yearly.national[y].backlog_t) }]}
          format={(v) => `${fmtTon(v)} ตัน`}
          formatDiff={(d) => `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmtTon(Math.abs(d))} ตัน`}
          formatTick={(v) => (v >= 1e6 ? `${v / 1e6} ล้าน` : fmtTon(v))}
        />
        <p className="muted small">หมายเหตุ: ปี 2567 หลายจังหวัดใช้ค่าขยะตกค้างซ้ำปีก่อน</p>
      </Card>
    </Section>
  )
}

// ---------- 4. การย้ายกลุ่ม ----------
// ?g= กลุ่ม (สมาชิกของปีที่เลือก แล้วติดตามชุดเดียวกันทุกปี) · ?s= สถานะของปีที่เลือก
function MovesSection({ year, params, update }) {
  const { yearly, names } = useData()
  const location = useLocation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('priority')
  const i = YEARS.indexOf(year)
  const hasPrev = i > 0
  const gParam = Number(params.get('g'))
  const g = yearly.cluster_ids.includes(gParam) ? gParam : null
  const status = hasPrev && MOVE_KEYS.includes(params.get('s')) ? params.get('s') : null

  const paths = names
    .filter((n) => g == null || yearly.provinces[n].cluster[i] === g)
    .sort(byThai)
    .map((name) => ({ name, path: pathOf(yearly.provinces[name].cluster, YEARS) }))
  const counts = hasPrev ? countMoves(paths, i) : null
  const searched = paths.filter((r) => r.name.includes(q.trim()))
  // จำนวนบนปุ่มสถานะนับตามคำค้น ตัวเลขสรุปด้านบนนับทั้งกลุ่มที่เลือก
  const found = hasPrev ? countMoves(searched, i) : null
  const rows = sortMoves(searched.filter((r) => !status || r.path[i].status === status), i, sort)
  const scope = g == null ? `ทั้ง ${paths.length} จังหวัด` : `จังหวัดที่อยู่กลุ่ม ${g} ในปี ${year} (${paths.length} จังหวัด) และติดตามชุดนี้ทุกปี`
  // ก่อนออกไปหน้าจังหวัด จำตำแหน่งส่วนนี้ไว้ กดย้อนกลับแล้วกลับมาที่เดิม
  const keepPlace = () => navigate({ search: location.search, hash: '#moves' }, { replace: true })

  return (
    <Section id="moves" title={hasPrev ? `การย้ายกลุ่ม ปี ${year} เทียบปี ${year - 1}` : `การย้ายกลุ่ม ปี ${year}`}>
      <Card>
        <div className="move-filter">
          <span className="small"><b>กลุ่ม</b> <span className="muted">(สมาชิกของปี {year})</span></span>
          <Select
            label="กรองตามกลุ่ม"
            value={g == null ? '' : String(g)}
            onChange={(v) => update({ g: v })}
            options={[{ value: '', label: 'ทุกกลุ่ม' }, ...yearly.cluster_ids.map((k) => ({ value: String(k), label: `กลุ่ม ${k} · ${yearly.cluster_names[k]}` }))]}
          />
        </div>
        {counts ? (
          <p className="move-headline">
            <span style={{ color: DELTA.better }}>ดีขึ้น {counts.up}</span> · <span style={{ color: DELTA.worse }}>แย่ลง {counts.down}</span> · อยู่กลุ่มเดิม {counts.same} จังหวัด
            {counts.missing > 0 && <span className="muted"> · ไม่มีข้อมูล {counts.missing}</span>}
          </p>
        ) : (
          <p className="move-headline">ปี {year} เป็นปีแรกของชุดข้อมูล ไม่มีปีก่อนสำหรับเปรียบเทียบ</p>
        )}
        <p className="muted small">{scope}</p>
        <CountChart paths={paths} year={year} />
        <p className="muted small">{MOVE_NOTE}</p>
      </Card>
      <Card title="ผลแต่ละปีของแต่ละจังหวัด">
        <p className="muted small card-sub">แต่ละช่องเทียบกับปีก่อนหน้า · อยู่กลุ่มเดิม ตัวเลขอาจเปลี่ยนได้ · ชี้หรือแตะป้ายเพื่อดูรายละเอียด กดชื่อจังหวัดเพื่อดูประวัติ</p>
        <div className="matrix-toolbar">
          <label className="matrix-search">
            ค้นหาจังหวัด
            <input type="search" className="pill-input" placeholder="พิมพ์ชื่อจังหวัด…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="matrix-sort">
            <span>เรียงจังหวัด</span>
            <Select label="เรียงจังหวัด" value={sort} onChange={setSort} options={SORT_OPTIONS} />
          </div>
        </div>
        <div className="status-filter" role="group" aria-label={`กรองตามสถานะปี ${year}`}>
          <button type="button" aria-pressed={!status} onClick={() => update({ s: null })}>ทั้งหมด <b>{searched.length}</b></button>
          {MOVE_KEYS.map((k) => (
            <button key={k} type="button" disabled={!hasPrev} aria-pressed={status === k} onClick={() => update({ s: status === k ? null : k })}>
              {STATUS_ICONS[k]} {MOVE_WORDS[k]} {found && <b>{found[k]}</b>}
            </button>
          ))}
        </div>
        <p className="matrix-count muted small" role="status">
          แสดง {rows.length} จาก {paths.length} จังหวัด{status && ` · เฉพาะที่${MOVE_WORDS[status]}ในปี ${year}`}
          {!hasPrev && ' · ปีแรกเรียงตามชื่อ'}
        </p>
        <MoveMatrix yearly={yearly} rows={rows} year={year} onOpen={keepPlace} />
        <p className="muted small">กลุ่ม 1 จัดการขยะดีที่สุด → 5 แย่ที่สุด · บนจอเล็กเลื่อนตารางซ้าย–ขวาเพื่อดูครบทุกปี</p>
      </Card>
    </Section>
  )
}
