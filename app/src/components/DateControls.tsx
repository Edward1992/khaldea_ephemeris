import { useCallback, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { CalendarDialog } from '@/components/CalendarDialog'
import { daysInMonth, fullDateLabel, timeLabel, type CivilDate, type YearSummary } from '@/lib/ephemeris'

interface DateControlsProps {
  date: CivilDate
  years: YearSummary[]
  onSubmit: (date: CivilDate) => void
  onShift: (amount: number) => void
  onToday: () => void
}

export function DateControls({ date, years, onSubmit, onShift, onToday }: DateControlsProps) {
  const [era, setEra] = useState(date.year < 0 ? 'bce' : 'ce')
  const [year, setYear] = useState(String(Math.abs(date.year)))
  const [month, setMonth] = useState(date.month)
  const [day, setDay] = useState(date.day)
  const [error, setError] = useState('')
  const [calendarOpen, setCalendarOpen] = useState(false)
  const calendarTrigger = useRef<HTMLButtonElement>(null)
  const availableYears = useMemo(() => new Set(years.map((item) => item.y)), [years])
  const signedYear = (era === 'bce' ? -1 : 1) * (Number(year) || 1)
  const maxDay = daysInMonth(signedYear, month)
  const effectiveDay = Math.min(day, maxDay)
  const closeCalendar = useCallback(() => {
    setCalendarOpen(false)
    window.requestAnimationFrame(() => calendarTrigger.current?.focus())
  }, [])

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const numericYear = Number(year)
    if (!Number.isInteger(numericYear) || numericYear < 1) {
      setError('年份请输入大于 0 的整数。')
      return
    }
    const next = { year: era === 'bce' ? -numericYear : numericYear, month, day: effectiveDay, hour: date.hour ?? 0, minute: date.minute ?? 0 }
    if (!availableYears.has(next.year)) {
      setError('这个年份不在当前星历库中，请更换年份。')
      return
    }
    if (effectiveDay < 1 || effectiveDay > daysInMonth(next.year, month)) {
      setError('请选择有效的日期。')
      return
    }
    setError('')
    onSubmit(next)
  }

  return (
    <section className="date-section" aria-labelledby="date-heading">
      <div className="section-heading">
        <div>
          <span className="section-index">01 / DATE</span>
          <h2 id="date-heading">选择观测日期</h2>
        </div>
        <button
          ref={calendarTrigger}
          type="button"
          className="icon-button calendar-button"
          onClick={() => setCalendarOpen(true)}
          disabled={!years.length}
          aria-label="打开日历选择日期"
          aria-haspopup="dialog"
          title="打开日历"
        ><CalendarDays size={18} aria-hidden="true" /></button>
      </div>
      <div className="date-stepper">
        <button type="button" className="icon-button" onClick={() => onShift(-1)} aria-label="前一天" title="前一天">
          <ChevronLeft size={18} />
        </button>
        <div className="current-date" aria-live="polite">
          <strong>{fullDateLabel(date)}</strong>
          <span>{timeLabel(date)}</span>
        </div>
        <button type="button" className="icon-button" onClick={() => onShift(1)} aria-label="后一天" title="后一天">
          <ChevronRight size={18} />
        </button>
      </div>
      <form onSubmit={submit} noValidate>
        <div className="date-form-grid">
          <label className="field era-field">
            <span>纪年</span>
            <select value={era} onChange={(event) => setEra(event.target.value)}>
              <option value="ce">公元</option>
              <option value="bce">公元前</option>
            </select>
          </label>
          <label className="field year-field">
            <span>年</span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max={era === 'bce' ? 600 : Math.max(2100, ...years.map((item) => item.y))}
              step="1"
              value={year}
              onChange={(event) => setYear(event.target.value)}
              aria-describedby={error ? 'date-error' : undefined}
            />
          </label>
          <label className="field">
            <span>月</span>
            <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
              {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => (
                <option key={value} value={value}>{value} 月</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>日</span>
            <select value={effectiveDay} onChange={(event) => setDay(Number(event.target.value))}>
              {Array.from({ length: maxDay }, (_, index) => index + 1).map((value) => (
                <option key={value} value={value}>{value} 日</option>
              ))}
            </select>
          </label>
        </div>
        {error && <p className="form-error" id="date-error" role="alert">{error}</p>}
        <div className="date-actions">
          <button type="submit" className="primary-button">生成星盘</button>
          <button type="button" className="text-button" onClick={onToday}>
            <RotateCcw size={14} aria-hidden="true" /> 回到今天
          </button>
        </div>
      </form>
      {calendarOpen && (
        <CalendarDialog date={date} years={years} onSelect={onSubmit} onClose={closeCalendar} />
      )}
    </section>
  )
}
