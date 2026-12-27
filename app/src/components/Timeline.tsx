import { Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import {
  compactYearLabel,
  daysInMonth,
  pad,
  type CivilDate,
  type TimeUnit,
  type YearSummary,
} from '@/lib/ephemeris'

interface TimelineProps {
  date: CivilDate
  unit: TimeUnit
  years: YearSummary[]
  playing: boolean
  disabled: boolean
  onToggle: () => void
  onUnit: (unit: TimeUnit) => void
  onValue: (value: number) => void
  onShift: (amount: number) => void
}

const UNITS: { id: TimeUnit; label: string; spoken: string }[] = [
  { id: 'year', label: '年', spoken: '逐年' },
  { id: 'month', label: '月', spoken: '逐月' },
  { id: 'day', label: '日', spoken: '逐日' },
  { id: 'hour', label: '时', spoken: '逐时' },
  { id: 'minute', label: '分', spoken: '逐分' },
]

export function Timeline({ date, unit, years, playing, disabled, onToggle, onUnit, onValue, onShift }: TimelineProps) {
  const unitInfo = UNITS.find((item) => item.id === unit) ?? UNITS[2]
  const yearIndex = Math.max(0, years.findIndex((item) => item.y === date.year))
  let min = 0
  let max = 0
  let value = 0
  let display = ''
  let ticks: { value: number; label: string }[] = []

  if (unit === 'year') {
    max = Math.max(0, years.length - 1)
    value = yearIndex
    display = compactYearLabel(date.year)
    ticks = years.length ? [0, Math.floor((years.length - 1) / 2), years.length - 1].map((index) => ({
      value: index,
      label: compactYearLabel(years[index].y),
    })) : []
  } else if (unit === 'month') {
    min = 1
    max = 12
    value = date.month
    display = `${pad(date.month)} / 12`
    ticks = [1, 3, 6, 9, 12].map((item) => ({ value: item, label: String(item) }))
  } else if (unit === 'day') {
    min = 1
    max = daysInMonth(date.year, date.month)
    value = date.day
    display = `${pad(date.day)} / ${max}`
    ticks = [1, 7, 14, 21, Math.min(28, max)].map((item) => ({ value: item, label: String(item) }))
  } else if (unit === 'hour') {
    max = 23
    value = date.hour ?? 0
    display = `${pad(value)} / 23`
    ticks = [0, 6, 12, 18, 23].map((item) => ({ value: item, label: pad(item) }))
  } else {
    max = 59
    value = date.minute ?? 0
    display = `${pad(value)} / 59`
    ticks = [0, 15, 30, 45, 59].map((item) => ({ value: item, label: pad(item) }))
  }

  const progress = max === min ? 0 : ((value - min) / (max - min)) * 100
  return (
    <section className="timeline" aria-label={`时间序列：${unitInfo.spoken}跳转`}>
      <div className="timeline-meta">
        <div>
          <span className="section-index">TIME SEQUENCE</span>
          <strong>{unitInfo.spoken}跳转</strong>
        </div>
        <span className="timeline-value">{display}</span>
      </div>
      <div className="time-unit-switch" role="group" aria-label="时间跳转单元">
        {UNITS.map((item) => (
          <button
            type="button"
            key={item.id}
            className={unit === item.id ? 'is-active' : ''}
            onClick={() => onUnit(item.id)}
            aria-pressed={unit === item.id}
            aria-label={`切换为${item.spoken}跳转`}
          >{item.label}</button>
        ))}
      </div>
      <div className="timeline-controls">
        <button type="button" className="icon-button" onClick={() => onShift(-1)} disabled={disabled} aria-label={`上一${unitInfo.label}`}>
          <SkipBack size={17} />
        </button>
        <button
          type="button"
          className={`play-button ${playing ? 'is-playing' : ''}`}
          onClick={onToggle}
          disabled={disabled}
          aria-label={playing ? `暂停${unitInfo.spoken}播放` : `开始${unitInfo.spoken}播放`}
          aria-pressed={playing}
        >
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <button type="button" className="icon-button" onClick={() => onShift(1)} disabled={disabled} aria-label={`下一${unitInfo.label}`}>
          <SkipForward size={17} />
        </button>
        <div className="range-wrap">
          <input
            className="day-range"
            type="range"
            min={min}
            max={max}
            step="1"
            value={value}
            disabled={disabled}
            onChange={(event) => onValue(Number(event.target.value))}
            aria-label={`按${unitInfo.label}调整时间`}
            style={{ '--range-progress': `${progress}%` } as React.CSSProperties}
          />
          <div className="range-labels" aria-hidden="true">
            {ticks.map((tick) => <span key={tick.value}>{tick.label}</span>)}
          </div>
        </div>
      </div>
    </section>
  )
}
