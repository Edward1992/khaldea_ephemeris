import { ExternalLink } from 'lucide-react'
import {
  BODIES,
  MOTION,
  longitudePosition,
  timeLabel,
  type CivilDate,
  type DayRecord,
  type MonthSource,
} from '@/lib/ephemeris'

interface PlanetTableProps {
  record: DayRecord | null
  selected: number
  onSelect: (index: number) => void
  source?: MonthSource
  date: CivilDate
  interpolated: boolean
}

export function PlanetTable({ record, selected, onSelect, source, date, interpolated }: PlanetTableProps) {
  const longitude = record?.[0]?.[selected]
  const body = BODIES[selected]
  const position = typeof longitude === 'number' ? longitudePosition(longitude) : null
  const motion = MOTION[record?.[1]?.[selected] ?? 0]

  return (
    <section className="planet-section" aria-labelledby="planet-heading">
      <div className="section-heading">
        <div>
          <span className="section-index">02 / CELESTIAL BODIES</span>
          <h2 id="planet-heading">天体位置</h2>
        </div>
        <span className="count-label">11 BODIES</span>
      </div>
      <div className="planet-table-header" aria-hidden="true">
        <span>天体</span><span>所在星座</span><span>状态</span>
      </div>
      <div className="planet-list" role="group" aria-label="当日天体黄经">
        {BODIES.map((item, index) => {
          const value = record?.[0]?.[index]
          const pos = typeof value === 'number' ? longitudePosition(value) : null
          const state = MOTION[record?.[1]?.[index] ?? 0]
          return (
            <button
              type="button"
              key={item.id}
              className={`planet-row ${selected === index ? 'is-selected' : ''}`}
              onClick={() => onSelect(index)}
              aria-pressed={selected === index}
              aria-label={`${item.name}，${pos?.full ?? '无数据'}，${state.label}`}
            >
              <span className="planet-name">
                <span className="planet-glyph" style={{ color: item.color }} aria-hidden="true">{item.glyph}</span>
                <span><strong>{item.name}</strong><small>{item.english}</small></span>
              </span>
              <span className="planet-position">
                {pos ? <><strong>{pos.sign.english}</strong><small>{pos.dms}</small></> : <strong>无数据</strong>}
              </span>
              <span className={`motion-badge motion-${state.tone}`} title={state.label}>
                {state.short}
              </span>
            </button>
          )
        })}
      </div>
      <div className="body-detail" aria-live="polite">
        <div className="body-detail-title">
          <span className="detail-glyph" style={{ color: body.color }} aria-hidden="true">{body.glyph}</span>
          <div><span>当前天体</span><h3>{body.name} <small>{body.english}</small></h3></div>
          <span className={`motion-label motion-${motion.tone}`}>{motion.label}</span>
        </div>
        <dl className="detail-grid">
          <div><dt>黄道位置</dt><dd>{position?.full ?? '—'}</dd></div>
          <div><dt>黄经数值</dt><dd>{typeof longitude === 'number' ? `${longitude.toFixed(5)}°` : '—'}</dd></div>
          <div><dt>英文星座</dt><dd>{position?.sign.english ?? '—'}</dd></div>
          <div><dt>观测时刻</dt><dd>{timeLabel(date)}</dd></div>
        </dl>
        {interpolated && <p className="interpolation-detail">黄经由相邻每日 00:00 GMT 记录线性插值；顺逆行状态沿用当日。</p>}
      </div>
      <div className="source-row">
        <span>数据源 · CyberWorld Khaldea</span>
        {source?.u && (
          <a href={source.u} target="_blank" rel="noreferrer">
            原始星历 <ExternalLink size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </section>
  )
}
