export type CalendarCode = 'G' | 'J' | string

export type DayRecord = [
  longitudes: (number | null)[],
  states: number[],
  lowConfidence: number,
  blank: number,
  calendar: CalendarCode,
]

export interface MonthSource {
  u: string
  i: string
}

export interface YearData {
  y: number
  e: string
  m: Record<string, MonthSource>
  d: Record<string, DayRecord>
}

export interface YearSummary {
  y: number
  n: number
  q: number
  b: number
}

export interface EphemerisIndex {
  source: string
  title: string
  generatedAt: string
  totalRecords: number
  years: YearSummary[]
}

export interface CivilDate {
  year: number
  month: number
  day: number
  hour?: number
  minute?: number
}

export type TimeUnit = 'year' | 'month' | 'day' | 'hour' | 'minute'

export interface BodyDefinition {
  id: string
  name: string
  english: string
  glyph: string
  color: string
  orbit: number
}

export const BODIES: BodyDefinition[] = [
  { id: 'sun', name: '太阳', english: 'Sun', glyph: '☉', color: '#ffca34', orbit: 68 },
  { id: 'moon', name: '月亮', english: 'Moon', glyph: '☽', color: '#d8e2ef', orbit: 86 },
  { id: 'node', name: '北交点', english: 'North Node', glyph: '☊', color: '#b7a6f4', orbit: 104 },
  { id: 'mercury', name: '水星', english: 'Mercury', glyph: '☿', color: '#7fd6c2', orbit: 122 },
  { id: 'venus', name: '金星', english: 'Venus', glyph: '♀', color: '#e9b8a8', orbit: 140 },
  { id: 'mars', name: '火星', english: 'Mars', glyph: '♂', color: '#f87171', orbit: 158 },
  { id: 'jupiter', name: '木星', english: 'Jupiter', glyph: '♃', color: '#eabf92', orbit: 176 },
  { id: 'saturn', name: '土星', english: 'Saturn', glyph: '♄', color: '#c7b988', orbit: 194 },
  { id: 'uranus', name: '天王星', english: 'Uranus', glyph: '♅', color: '#78dce8', orbit: 212 },
  { id: 'neptune', name: '海王星', english: 'Neptune', glyph: '♆', color: '#7da9ec', orbit: 230 },
  { id: 'pluto', name: '冥王星', english: 'Pluto', glyph: '♇', color: '#d99ab6', orbit: 248 },
]

export const ZODIAC = [
  { name: '白羊座', english: 'Aries', glyph: '♈︎' },
  { name: '金牛座', english: 'Taurus', glyph: '♉︎' },
  { name: '双子座', english: 'Gemini', glyph: '♊︎' },
  { name: '巨蟹座', english: 'Cancer', glyph: '♋︎' },
  { name: '狮子座', english: 'Leo', glyph: '♌︎' },
  { name: '处女座', english: 'Virgo', glyph: '♍︎' },
  { name: '天秤座', english: 'Libra', glyph: '♎︎' },
  { name: '天蝎座', english: 'Scorpio', glyph: '♏︎' },
  { name: '射手座', english: 'Sagittarius', glyph: '♐︎' },
  { name: '摩羯座', english: 'Capricorn', glyph: '♑︎' },
  { name: '水瓶座', english: 'Aquarius', glyph: '♒︎' },
  { name: '双鱼座', english: 'Pisces', glyph: '♓︎' },
]

export const MOTION = [
  { label: '待核对', short: '—', tone: 'unknown' },
  { label: '顺行', short: 'D', tone: 'direct' },
  { label: '逆行', short: 'R', tone: 'retrograde' },
  { label: '留驻转顺', short: 'SD', tone: 'station' },
  { label: '留驻转逆', short: 'SR', tone: 'station' },
] as const

export function dateKey(date: CivilDate) {
  return `${date.month}-${date.day}`
}

export function yearLabel(year: number) {
  return year < 0 ? `公元前 ${Math.abs(year)} 年` : `公元 ${year} 年`
}

export function compactYearLabel(year: number) {
  return year < 0 ? `前${Math.abs(year)}` : `${year}`
}

export function fullDateLabel(date: CivilDate) {
  return `${yearLabel(date.year)} ${date.month} 月 ${date.day} 日`
}

export function timeLabel(date: CivilDate) {
  return `${pad(date.hour ?? 0)}:${pad(date.minute ?? 0)} GMT`
}

export function fullDateTimeLabel(date: CivilDate) {
  return `${fullDateLabel(date)} ${timeLabel(date)}`
}

export function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function normalizeLongitude(longitude: number) {
  return ((longitude % 360) + 360) % 360
}

export function longitudePosition(longitude: number) {
  const totalSeconds = Math.round(normalizeLongitude(longitude) * 3600) % (360 * 3600)
  const signIndex = Math.floor(totalSeconds / (30 * 3600))
  const withinSign = totalSeconds - signIndex * 30 * 3600
  const degrees = Math.floor(withinSign / 3600)
  const minutes = Math.floor((withinSign % 3600) / 60)
  const seconds = withinSign % 60
  return {
    sign: ZODIAC[signIndex],
    signIndex,
    degrees,
    minutes,
    seconds,
    dms: `${pad(degrees)}°${pad(minutes)}′${pad(seconds)}″`,
    full: `${ZODIAC[signIndex].name} ${pad(degrees)}°${pad(minutes)}′${pad(seconds)}″`,
  }
}

export function isGregorianDate(date: CivilDate) {
  if (date.year > 1582) return true
  if (date.year < 1582) return false
  if (date.month > 10) return true
  if (date.month < 10) return false
  return date.day >= 15
}

export function isLeapYear(year: number, gregorian = year >= 1582) {
  return gregorian ? year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) : year % 4 === 0
}

export function daysInMonth(year: number, month: number) {
  if (month === 2) return isLeapYear(year, isGregorianDate({ year, month, day: 1 })) ? 29 : 28
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

export function shiftCivilDate(date: CivilDate, amount: number): CivilDate {
  const next = { ...date }
  const direction = amount >= 0 ? 1 : -1
  for (let count = 0; count < Math.abs(amount); count += 1) {
    next.day += direction
    if (next.day > daysInMonth(next.year, next.month)) {
      next.day = 1
      next.month += 1
      if (next.month > 12) {
        next.month = 1
        next.year += next.year === -1 ? 2 : 1
      }
    } else if (next.day < 1) {
      next.month -= 1
      if (next.month < 1) {
        next.month = 12
        next.year -= next.year === 1 ? 2 : 1
      }
      next.day = daysInMonth(next.year, next.month)
    }
    if (next.year === 1582 && next.month === 10 && next.day === 5 && direction > 0) next.day = 15
    if (next.year === 1582 && next.month === 10 && next.day === 14 && direction < 0) next.day = 4
  }
  return next
}

export function shiftDateTime(date: CivilDate, amount: number, unit: TimeUnit): CivilDate {
  if (unit === 'day') return shiftCivilDate(date, amount)
  if (unit === 'hour' || unit === 'minute') {
    const total = (date.hour ?? 0) * 60 + (date.minute ?? 0) + amount * (unit === 'hour' ? 60 : 1)
    const dayDelta = Math.floor(total / 1440)
    const minuteOfDay = ((total % 1440) + 1440) % 1440
    const shifted = shiftCivilDate(date, dayDelta)
    return { ...shifted, hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60 }
  }
  const next = { ...date }
  const direction = amount >= 0 ? 1 : -1
  for (let count = 0; count < Math.abs(amount); count += 1) {
    if (unit === 'year') {
      next.year += direction
      if (next.year === 0) next.year += direction
    } else {
      next.month += direction
      if (next.month > 12) {
        next.month = 1
        next.year += next.year === -1 ? 2 : 1
      } else if (next.month < 1) {
        next.month = 12
        next.year -= next.year === 1 ? 2 : 1
      }
    }
    next.day = Math.min(next.day, daysInMonth(next.year, next.month))
  }
  return next
}

export function interpolateDailyRecords(current: DayRecord | null, next: DayRecord | null, date: CivilDate) {
  const fraction = ((date.hour ?? 0) * 60 + (date.minute ?? 0)) / 1440
  if (!current) return { record: null, interpolated: false, complete: false }
  if (fraction === 0) return { record: current, interpolated: false, complete: true }
  if (!next) return { record: current, interpolated: true, complete: false }
  let complete = true
  const longitudes = current[0].map((value, index) => {
    if (typeof value !== 'number') return null
    const nextValue = next[0][index]
    if (typeof nextValue !== 'number') {
      complete = false
      return value
    }
    const delta = ((nextValue - value + 540) % 360) - 180
    return normalizeLongitude(value + delta * fraction)
  })
  return {
    record: [longitudes, [...current[1]], current[2], current[3], current[4]] as DayRecord,
    interpolated: true,
    complete,
  }
}

export function isGregorianGapDate(date: CivilDate) {
  return date.year === 1582 && date.month === 10 && date.day >= 5 && date.day <= 14
}

export function weekdayMondayIndex(year: number, month: number, day: number) {
  const a = Math.floor((14 - month) / 12)
  const y = year + 4800 - a
  const m = month + 12 * a - 3
  const gregorian = isGregorianDate({ year, month, day })
  const jdn = gregorian
    ? day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045
    : day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083
  return jdn % 7
}

export function sameDate(a: CivilDate, b: CivilDate) {
  return a.year === b.year && a.month === b.month && a.day === b.day
}

export function pointAt(longitude: number, radius: number, center = 380) {
  const angle = (normalizeLongitude(longitude) - 90) * (Math.PI / 180)
  return { x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle), angle }
}

export function formatRecordCount(value: number) {
  return new Intl.NumberFormat('zh-CN').format(value)
}
