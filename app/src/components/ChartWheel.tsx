import { forwardRef } from 'react'
import { Orbit, RotateCcw, Tags } from 'lucide-react'
import {
  BODIES,
  ZODIAC,
  compactYearLabel,
  fullDateTimeLabel,
  longitudePosition,
  pointAt,
  timeLabel,
  type CivilDate,
  type DayRecord,
} from '@/lib/ephemeris'

interface ChartWheelProps {
  date: CivilDate
  record: DayRecord | null
  selected: number
  onSelect: (index: number) => void
  loading: boolean
  error: string
  onRetry: () => void
  showLabels: boolean
  onToggleLabels: () => void
  showOrbits: boolean
  onToggleOrbits: () => void
  interpolated: boolean
  interpolationComplete: boolean
}

function sectorPath(start: number, end: number, inner: number, outer: number) {
  const a = pointAt(start, outer)
  const b = pointAt(end, outer)
  const c = pointAt(end, inner)
  const d = pointAt(start, inner)
  return `M ${a.x} ${a.y} A ${outer} ${outer} 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${inner} ${inner} 0 0 0 ${d.x} ${d.y} Z`
}

export const ChartWheel = forwardRef<SVGSVGElement, ChartWheelProps>(function ChartWheel({
  date,
  record,
  selected,
  onSelect,
  loading,
  error,
  onRetry,
  showLabels,
  onToggleLabels,
  showOrbits,
  onToggleOrbits,
  interpolated,
  interpolationComplete,
}, ref) {
  const selectedLongitude = record?.[0]?.[selected]
  const selectedBody = BODIES[selected]
  const selectedPosition = typeof selectedLongitude === 'number' ? longitudePosition(selectedLongitude) : null

  return (
    <section className="chart-panel" aria-labelledby="chart-heading">
      <div className="chart-toolbar">
        <div>
          <span className="section-index">TROPICAL ZODIAC · GMT</span>
          <h1 id="chart-heading">黄道星盘</h1>
        </div>
        <div className="chart-view-controls" aria-label="星盘显示选项">
          <button type="button" className={`view-toggle ${showOrbits ? 'is-active' : ''}`} onClick={onToggleOrbits} aria-pressed={showOrbits}>
            <Orbit size={15} aria-hidden="true" /> 轨道
          </button>
          <button type="button" className={`view-toggle ${showLabels ? 'is-active' : ''}`} onClick={onToggleLabels} aria-pressed={showLabels}>
            <Tags size={15} aria-hidden="true" /> 标签
          </button>
        </div>
      </div>
      <div className="chart-stage">
        <div className="chart-coordinate-note" aria-hidden="true">
          <span>LONGITUDE 0–360°</span>
          <span>{record?.[4] === 'J' ? 'JULIAN' : 'GREGORIAN'}</span>
        </div>
        <svg
          ref={ref}
          className={`chart-svg ${loading ? 'is-loading' : ''}`}
          viewBox="0 0 760 760"
          role="img"
          aria-labelledby="chart-svg-title chart-svg-desc"
          xmlns="http://www.w3.org/2000/svg"
        >
          <title id="chart-svg-title">{fullDateTimeLabel(date)}黄道星盘</title>
          <desc id="chart-svg-desc">十二星座环与十一个天体位置。天体按{interpolated ? '相邻每日黄经插值' : '当日黄经'}排列，轨道半径仅用于区分天体。</desc>
          <defs>
            <radialGradient id="chart-core" cx="50%" cy="45%" r="58%">
              <stop offset="0%" stopColor="#172238" />
              <stop offset="72%" stopColor="#0c1220" />
              <stop offset="100%" stopColor="#050810" />
            </radialGradient>
            <filter id="selected-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <circle cx="380" cy="380" r="337" className="chart-backdrop" fill="url(#chart-core)" />
          <g className="star-field" aria-hidden="true">
            {Array.from({ length: 52 }, (_, index) => (
              <circle
                key={index}
                cx={42 + ((index * 137.5) % 676)}
                cy={35 + ((index * 83.7) % 684)}
                r={index % 7 === 0 ? 1.25 : 0.65}
              />
            ))}
          </g>
          <text x="380" y="418" textAnchor="middle" className="year-watermark" aria-hidden="true">
            {compactYearLabel(date.year)}
          </text>
          <g className="zodiac-ring" aria-hidden="true">
            {ZODIAC.map((sign, index) => {
              const labelPoint = pointAt(index * 30 + 15, 299)
              return (
                <g key={sign.english}>
                  <path d={sectorPath(index * 30, index * 30 + 30, 278, 322)} className={index % 2 ? 'zodiac-sector alternate' : 'zodiac-sector'} />
                  <text x={labelPoint.x} y={labelPoint.y + 6} textAnchor="middle" className="zodiac-glyph">{sign.glyph}</text>
                </g>
              )
            })}
            {Array.from({ length: 120 }, (_, index) => {
              const longitude = index * 3
              const major = longitude % 30 === 0
              const start = pointAt(longitude, major ? 326 : 328)
              const end = pointAt(longitude, major ? 335 : 333)
              return <line key={longitude} x1={start.x} y1={start.y} x2={end.x} y2={end.y} className={major ? 'degree-tick major' : 'degree-tick'} />
            })}
            <circle cx="380" cy="380" r="278" className="ring-line" />
            <circle cx="380" cy="380" r="268" className="ring-line faint" />
          </g>
          {showOrbits && (
            <g className="orbit-lines" aria-hidden="true">
              {BODIES.map((body, index) => (
                <circle key={body.id} cx="380" cy="380" r={body.orbit} className={selected === index ? 'orbit-line selected' : 'orbit-line'} style={selected === index ? { stroke: body.color } : undefined} />
              ))}
            </g>
          )}
          {typeof selectedLongitude === 'number' && (
            <line
              x1={pointAt(selectedLongitude, 45).x}
              y1={pointAt(selectedLongitude, 45).y}
              x2={pointAt(selectedLongitude, 264).x}
              y2={pointAt(selectedLongitude, 264).y}
              className="selected-radius"
              style={{ stroke: selectedBody.color }}
              aria-hidden="true"
            />
          )}
          <g className="chart-center" aria-hidden="true">
            <circle cx="380" cy="380" r="42" />
            <text x="380" y="389" textAnchor="middle" className="center-sun">☉</text>
            <text x="380" y="450" textAnchor="middle" className="center-label">KHALDEA</text>
            <text x="380" y="468" textAnchor="middle" className="center-date">{String(date.month).padStart(2, '0')} · {String(date.day).padStart(2, '0')}</text>
            <text x="380" y="486" textAnchor="middle" className="center-time">{timeLabel(date)}</text>
          </g>
          <g className="planet-markers">
            {BODIES.map((body, index) => {
              const longitude = record?.[0]?.[index]
              if (typeof longitude !== 'number') return null
              const point = pointAt(longitude, body.orbit)
              const pos = longitudePosition(longitude)
              const isSelected = selected === index
              return (
                <g
                  key={body.id}
                  className={`planet-marker ${isSelected ? 'is-selected' : ''}`}
                  style={{ transform: `translate(${point.x}px, ${point.y}px)`, '--body-color': body.color } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  aria-label={`${body.name}，${pos.full}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelect(index)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelect(index)
                    }
                  }}
                >
                  <title>{body.name} · {pos.full}</title>
                  <circle r="25" className="marker-hit-area" />
                  {isSelected && <circle r="22" className="marker-halo" filter="url(#selected-glow)" />}
                  <circle r={isSelected ? 17 : 14} className="marker-disc" />
                  <text x="0" y="6" textAnchor="middle" className="marker-glyph">{body.glyph}</text>
                  {showLabels && (
                    <text x="20" y="-17" className="marker-label">
                      {body.english}<tspan x="20" dy="13">{pos.dms}</tspan>
                    </text>
                  )}
                </g>
              )
            })}
          </g>
        </svg>
        {(loading || error || !record) && (
          <div className="chart-state" role={error ? 'alert' : 'status'}>
            {loading ? (
              <><span className="loading-orbit" aria-hidden="true" /><strong>正在读取 {compactYearLabel(date.year)} 年星历</strong><span>按需加载年度数据</span></>
            ) : error ? (
              <><strong>星历暂时无法读取</strong><span>{error}</span><button type="button" className="secondary-button" onClick={onRetry}><RotateCcw size={14} /> 重试</button></>
            ) : (
              <><strong>这一天没有星历记录</strong><span>可能处于历法转换空档，或原始数据尚未补录。</span></>
            )}
          </div>
        )}
        <div className="chart-selection-readout" aria-live="polite">
          <span style={{ color: selectedBody.color }} aria-hidden="true">{selectedBody.glyph}</span>
          <strong>{selectedBody.english}</strong>
          <span>{selectedPosition ? `${selectedPosition.sign.english} ${selectedPosition.dms}` : 'NO DATA'}</span>
        </div>
      </div>
      <div className="chart-footnote">
        <span><i className="legend-dot direct" /> 顺行 D</span>
        <span><i className="legend-dot retrograde" /> 逆行 R</span>
        <span><i className="legend-dot station" /> 留驻 SD / SR</span>
        <span className="chart-disclaimer">{interpolated ? `时分插值 · ${timeLabel(date)}` : '原始每日 00:00 GMT'} · 轨道间距非真实距离</span>
      </div>
      {interpolated && !interpolationComplete && (
        <p className="quality-notice" role="note">次日数据不完整，缺失天体暂时沿用当日黄经；插值结果请结合原始星历核对。</p>
      )}
      {record && (record[2] > 0 || record[3] > 0) && (
        <p className="quality-notice" role="note">数据提示：当日含 {record[2]} 个低置信单元格、{record[3]} 个空白单元格，请结合原始星历核对。</p>
      )}
    </section>
  )
})
