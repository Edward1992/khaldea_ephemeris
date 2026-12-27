import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Radio, X } from 'lucide-react'
import { ChartWheel } from '@/components/ChartWheel'
import { DateControls } from '@/components/DateControls'
import { PlanetTable } from '@/components/PlanetTable'
import { Timeline } from '@/components/Timeline'
import { useEphemeris } from '@/hooks/useEphemeris'
import {
  dateKey,
  daysInMonth,
  formatRecordCount,
  interpolateDailyRecords,
  pad,
  shiftCivilDate,
  shiftDateTime,
  type CivilDate,
  type TimeUnit,
} from '@/lib/ephemeris'

function today(): CivilDate {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), hour: 0, minute: 0 }
}

function initialDate(): CivilDate {
  const params = new URLSearchParams(window.location.search)
  const year = Number(params.get('year'))
  const month = Number(params.get('month'))
  const day = Number(params.get('day'))
  const hour = params.has('hour') ? Number(params.get('hour')) : 0
  const minute = params.has('minute') ? Number(params.get('minute')) : 0
  if (Number.isInteger(year) && year !== 0 && month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
    return { year, month, day, hour, minute }
  }
  return today()
}

const EXPORT_CSS = `
  text{font-family:'JetBrains Mono','PingFang SC',sans-serif}.chart-backdrop{stroke:#1a2540;stroke-width:1}.star-field{fill:#d8e2ef;opacity:.18}.year-watermark{fill:#e4e5f9;opacity:.04;font-size:116px;font-weight:300;letter-spacing:-8px}.zodiac-sector{fill:#111a2b;stroke:#263652;stroke-width:.6}.zodiac-sector.alternate{fill:#0c1424}.zodiac-glyph{fill:#9caec7;font-size:22px}.degree-tick{stroke:#40516c;stroke-width:.65}.degree-tick.major{stroke:#ffca34;stroke-width:1.25}.ring-line{fill:none;stroke:#354560;stroke-width:1}.ring-line.faint{stroke:#1a2540;stroke-dasharray:2 5}.orbit-line{fill:none;stroke:#2a3a55;stroke-width:.7}.orbit-line.selected{stroke-width:1.25;stroke-dasharray:3 4;opacity:.8}.selected-radius{stroke-width:.8;stroke-dasharray:2 4;opacity:.5}.chart-center circle{fill:#0c1220;stroke:#5f5331;stroke-width:1}.center-sun{fill:#ffca34;font-size:38px}.center-label{fill:#8393aa;font-size:9px;letter-spacing:3px}.center-date{fill:#d8e2ef;font-size:12px;letter-spacing:2px}.center-time{fill:#8393aa;font-size:9px;letter-spacing:1px}.planet-marker{cursor:pointer;outline:none}.marker-hit-area{fill:transparent}.marker-disc{fill:#0c1220;stroke:var(--body-color);stroke-width:1.4}.marker-halo{fill:none;stroke:var(--body-color);stroke-width:1;opacity:.6}.marker-glyph{fill:var(--body-color);font-size:19px}.marker-label{fill:#d8e2ef;font-size:10px;paint-order:stroke;stroke:#050810;stroke-width:4px;stroke-linejoin:round}.marker-label tspan{fill:#8e9eb4;font-size:9px}.planet-marker.is-selected .marker-disc{fill:#172238;stroke-width:2}
`

function fileDate(date: CivilDate) {
  const year = date.year < 0 ? `bce-${Math.abs(date.year)}` : String(date.year)
  return `${year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}-${pad(date.hour ?? 0)}-${pad(date.minute ?? 0)}`
}

export default function App() {
  const [date, setDate] = useState<CivilDate>(initialDate)
  const nextDate = shiftCivilDate(date, 1)
  const needsInterpolation = (date.hour ?? 0) > 0 || (date.minute ?? 0) > 0
  const adjacentYear = needsInterpolation && nextDate.year !== date.year ? nextDate.year : undefined
  const {
    index,
    indexError,
    yearData,
    yearLoading,
    yearError,
    nextYearData,
    nextYearLoading,
    nextYearError,
    reload,
  } = useEphemeris(date.year, adjacentYear)
  const [stepUnit, setStepUnit] = useState<TimeUnit>('day')
  const [selected, setSelected] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [showLabels, setShowLabels] = useState(false)
  const [showOrbits, setShowOrbits] = useState(true)
  const [toast, setToast] = useState('')
  const [exporting, setExporting] = useState(false)
  const chartRef = useRef<SVGSVGElement>(null)
  const baseRecord = yearData?.y === date.year ? yearData.d[dateKey(date)] ?? null : null
  const nextRecord = nextDate.year === date.year
    ? yearData?.d[dateKey(nextDate)] ?? null
    : nextYearData?.y === nextDate.year ? nextYearData.d[dateKey(nextDate)] ?? null : null
  const interpolation = interpolateDailyRecords(baseRecord, needsInterpolation ? nextRecord : null, date)
  const record = interpolation.record
  const dataLoading = yearLoading || (needsInterpolation && nextYearLoading)
  const source = yearData?.y === date.year ? yearData.m[String(date.month)] : undefined
  const years = index?.years ?? []

  useEffect(() => {
    if (!index) return
    if (!index.years.some((item) => item.y === date.year)) {
      setDate(today())
      setPlaying(false)
    }
  }, [index, date.year])

  useEffect(() => {
    const params = new URLSearchParams()
    params.set('year', String(date.year))
    params.set('month', String(date.month))
    params.set('day', String(date.day))
    params.set('hour', String(date.hour ?? 0))
    params.set('minute', String(date.minute ?? 0))
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`)
  }, [date])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!playing || dataLoading || !index) return
    const timer = window.setTimeout(() => {
      const next = shiftDateTime(date, 1, stepUnit)
      if (!index.years.some((item) => item.y === next.year)) {
        setPlaying(false)
        setToast('已到达连续星历数据的末尾')
        return
      }
      setDate(next)
    }, 850)
    return () => window.clearTimeout(timer)
  }, [playing, dataLoading, date, index, stepUnit])

  const changeDate = useCallback((next: CivilDate) => {
    if (index && !index.years.some((item) => item.y === next.year)) {
      setToast('已经到达星历数据的边界')
      return
    }
    setPlaying(false)
    setDate(next)
  }, [index])

  function changeStepUnit(next: TimeUnit) {
    setPlaying(false)
    setStepUnit(next)
  }

  function changeTimelineValue(value: number) {
    if (stepUnit === 'year') {
      const targetYear = years[value]?.y
      if (targetYear !== undefined) {
        changeDate({ ...date, year: targetYear, day: Math.min(date.day, daysInMonth(targetYear, date.month)) })
      }
    } else if (stepUnit === 'month') {
      changeDate({ ...date, month: value, day: Math.min(date.day, daysInMonth(date.year, value)) })
    } else if (stepUnit === 'day') {
      changeDate({ ...date, day: value })
    } else if (stepUnit === 'hour') {
      changeDate({ ...date, hour: value })
    } else {
      changeDate({ ...date, minute: value })
    }
  }

  async function copyLink() {
    const link = window.location.href
    try {
      await navigator.clipboard.writeText(link)
      setToast('日期链接已复制')
    } catch {
      const input = document.createElement('textarea')
      input.value = link
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      input.remove()
      setToast('日期链接已复制')
    }
  }

  async function exportPng() {
    if (!chartRef.current || !record) {
      setToast('当前没有可导出的星盘')
      return
    }
    setExporting(true)
    try {
      const clone = chartRef.current.cloneNode(true) as SVGSVGElement
      clone.setAttribute('width', '1520')
      clone.setAttribute('height', '1520')
      clone.classList.remove('is-loading')
      const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
      style.textContent = EXPORT_CSS
      clone.prepend(style)
      const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const image = new Image()
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('星盘图像生成失败'))
        image.src = url
      })
      const canvas = document.createElement('canvas')
      canvas.width = 1520
      canvas.height = 1520
      const context = canvas.getContext('2d')
      if (!context) throw new Error('浏览器无法创建图像画布')
      context.fillStyle = '#050810'
      context.fillRect(0, 0, 1520, 1520)
      context.drawImage(image, 0, 0, 1520, 1520)
      URL.revokeObjectURL(url)
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!png) throw new Error('PNG 导出失败')
      const downloadUrl = URL.createObjectURL(png)
      const anchor = document.createElement('a')
      anchor.href = downloadUrl
      anchor.download = `khaldea-${fileDate(date)}.png`
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
      setToast('星盘 PNG 已导出')
    } catch (error) {
      setToast(error instanceof Error ? error.message : '导出失败，请重试')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="4" /><circle cx="20" cy="20" r="11" /><circle cx="20" cy="20" r="18" />
            <circle cx="31" cy="20" r="2.5" className="brand-planet" /><path d="M20 0v7M20 33v7M0 20h7M33 20h7" />
          </svg>
          <div><strong>KHALDEA</strong><span>星盘仪 / EPHEMERIS ATLAS</span></div>
        </div>
        <div className="library-status" title="本地星历库">
          <Radio size={14} aria-hidden="true" />
          <span>{index ? `${formatRecordCount(index.totalRecords)} 条逐日记录` : '正在连接星历库'}</span>
          <i className={index ? 'status-dot ready' : 'status-dot'} />
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-button copy-button" onClick={copyLink}>
            <Copy size={15} aria-hidden="true" /><span>复制日期链接</span>
          </button>
          <button type="button" className="primary-button export-button" onClick={exportPng} disabled={exporting || !record}>
            <Download size={15} aria-hidden="true" /><span>{exporting ? '正在导出' : '导出星盘'}</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <div className="visual-column">
          <ChartWheel
            ref={chartRef}
            date={date}
            record={record}
            selected={selected}
            onSelect={setSelected}
            loading={dataLoading && !indexError}
            error={indexError || yearError || nextYearError}
            onRetry={reload}
            showLabels={showLabels}
            onToggleLabels={() => setShowLabels((value) => !value)}
            showOrbits={showOrbits}
            onToggleOrbits={() => setShowOrbits((value) => !value)}
            interpolated={interpolation.interpolated}
            interpolationComplete={interpolation.complete}
          />
          <Timeline
            date={date}
            unit={stepUnit}
            years={years}
            playing={playing}
            disabled={!record || dataLoading}
            onToggle={() => setPlaying((value) => !value)}
            onUnit={changeStepUnit}
            onValue={changeTimelineValue}
            onShift={(amount) => changeDate(shiftDateTime(date, amount, stepUnit))}
          />
        </div>
        <aside className="data-column">
          <DateControls
            key={`${date.year}-${date.month}-${date.day}`}
            date={date}
            years={years}
            onSubmit={changeDate}
            onShift={(amount) => changeDate(shiftCivilDate(date, amount))}
            onToday={() => changeDate(today())}
          />
          <PlanetTable record={record} selected={selected} onSelect={setSelected} source={source} date={date} interpolated={interpolation.interpolated} />
          <footer className="data-note">
            <p>黄道坐标 · 每日 00:00 GMT 原始数据 · 时分线性插值</p>
            <p>公元前 600 年—公元 2100 年 · 缺失数据按原样标注</p>
          </footer>
        </aside>
      </main>

      {toast && (
        <div className="toast" role="status">
          <Check size={16} aria-hidden="true" /><span>{toast}</span>
          <button type="button" onClick={() => setToast('')} aria-label="关闭提示"><X size={15} /></button>
        </div>
      )}
    </div>
  )
}
