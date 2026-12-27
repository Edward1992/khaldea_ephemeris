import { useCallback, useEffect, useState } from 'react'
import type { EphemerisIndex, YearData } from '@/lib/ephemeris'

const INDEX_URL = `${import.meta.env.BASE_URL}data/index.json`
const yearCache = new Map<number, YearData>()

type YearResult = {
  year: number
  retry: number
  data?: YearData
  error?: string
}

function useYearData(year: number | null, retry: number) {
  const [result, setResult] = useState<YearResult | null>(null)

  useEffect(() => {
    if (year === null || yearCache.has(year)) return
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}data/years/${year}.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`该年份数据加载失败（${response.status}）`)
        return response.json() as Promise<YearData>
      })
      .then((data) => {
        yearCache.set(year, data)
        setResult({ year, retry, data })
      })
      .catch((error: Error) => {
        if (error.name !== 'AbortError') setResult({ year, retry, error: error.message })
      })
    return () => controller.abort()
  }, [year, retry])

  const cached = year === null ? undefined : yearCache.get(year)
  const currentResult = result?.year === year && result.retry === retry ? result : null
  const data = cached ?? currentResult?.data ?? null
  const error = cached || year === null ? '' : currentResult?.error ?? ''
  const loading = year !== null && !data && !error
  return { data, loading, error }
}

export function useEphemeris(year: number, adjacentYear?: number) {
  const [index, setIndex] = useState<EphemerisIndex | null>(null)
  const [indexError, setIndexError] = useState('')
  const [retry, setRetry] = useState(0)
  const current = useYearData(year, retry)
  const adjacent = useYearData(adjacentYear ?? null, retry)

  useEffect(() => {
    const controller = new AbortController()
    fetch(INDEX_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`星历索引加载失败（${response.status}）`)
        return response.json() as Promise<EphemerisIndex>
      })
      .then(setIndex)
      .catch((error: Error) => {
        if (error.name !== 'AbortError') setIndexError(error.message)
      })
    return () => controller.abort()
  }, [retry])

  const reload = useCallback(() => {
    setIndexError('')
    setRetry((value) => value + 1)
  }, [])

  return {
    index,
    indexError,
    yearData: current.data,
    yearLoading: current.loading,
    yearError: current.error,
    nextYearData: adjacent.data,
    nextYearLoading: adjacent.loading,
    nextYearError: adjacent.error,
    reload,
  }
}
