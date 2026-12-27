import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import {
  daysInMonth,
  fullDateLabel,
  isGregorianGapDate,
  sameDate,
  weekdayMondayIndex,
  yearLabel,
  type CivilDate,
  type YearSummary,
} from '@/lib/ephemeris'

interface CalendarDialogProps {
  date: CivilDate
  years: YearSummary[]
  onSelect: (date: CivilDate) => void
  onClose: () => void
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

export function CalendarDialog({ date, years, onSelect, onClose }: CalendarDialogProps) {
  const [viewYear, setViewYear] = useState(date.year)
  const [viewMonth, setViewMonth] = useState(date.month)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const yearIndex = years.findIndex((item) => item.y === viewYear)
  const dayCount = daysInMonth(viewYear, viewMonth)
  const leadingDays = weekdayMondayIndex(viewYear, viewMonth, 1)
  const now = new Date()
  const today: CivilDate = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }

  useEffect(() => {
    closeRef.current?.focus()
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex="0"]',
      ))
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  function moveMonth(amount: number) {
    const month = viewMonth + amount
    if (month >= 1 && month <= 12) {
      setViewMonth(month)
      return
    }
    const targetYear = years[yearIndex + amount]?.y
    if (targetYear !== undefined) {
      setViewYear(targetYear)
      setViewMonth(month > 12 ? 1 : 12)
    }
  }

  function selectDay(day: number) {
    onSelect({ year: viewYear, month: viewMonth, day, hour: date.hour ?? 0, minute: date.minute ?? 0 })
    onClose()
  }

  return createPortal(
    <div className="calendar-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className="calendar-dialog" role="dialog" aria-modal="true" aria-labelledby="calendar-title" ref={dialogRef}>
        <div className="calendar-dialog-header">
          <div>
            <span className="section-index">OBSERVATION CALENDAR</span>
            <h2 id="calendar-title">选择日期</h2>
          </div>
          <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="关闭日历">
            <X size={18} />
          </button>
        </div>
        <div className="calendar-navigation">
          <button
            type="button"
            className="icon-button"
            onClick={() => moveMonth(-1)}
            disabled={viewMonth === 1 && yearIndex <= 0}
            aria-label="上个月"
          ><ChevronLeft size={18} /></button>
          <div className="calendar-selects">
            <select value={viewYear} onChange={(event) => setViewYear(Number(event.target.value))} aria-label="日历年份">
              {years.map((item) => <option key={item.y} value={item.y}>{yearLabel(item.y)}</option>)}
            </select>
            <select value={viewMonth} onChange={(event) => setViewMonth(Number(event.target.value))} aria-label="日历月份">
              {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => <option key={month} value={month}>{month} 月</option>)}
            </select>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => moveMonth(1)}
            disabled={viewMonth === 12 && yearIndex === years.length - 1}
            aria-label="下个月"
          ><ChevronRight size={18} /></button>
        </div>
        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
        </div>
        <div className="calendar-grid" role="group" aria-label={`${yearLabel(viewYear)} ${viewMonth} 月`}>
          {Array.from({ length: leadingDays }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
          {Array.from({ length: dayCount }, (_, index) => index + 1).map((day) => {
            const dayDate = { year: viewYear, month: viewMonth, day }
            const gap = isGregorianGapDate(dayDate)
            const selected = sameDate(dayDate, date)
            const isToday = sameDate(dayDate, today)
            return (
              <button
                type="button"
                key={day}
                className={`calendar-day ${selected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                disabled={gap}
                title={gap ? '1582 年历法转换空档' : fullDateLabel(dayDate)}
                aria-label={`${fullDateLabel(dayDate)}${gap ? '，历法转换空档' : ''}`}
                aria-pressed={selected}
                onClick={() => selectDay(day)}
              >{day}</button>
            )
          })}
        </div>
        <div className="calendar-footer">
          <span>选择日期会保留当前时与分</span>
          <button type="button" className="text-button" onClick={() => {
            onSelect({ ...today, hour: date.hour ?? 0, minute: date.minute ?? 0 })
            onClose()
          }}>今天</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
