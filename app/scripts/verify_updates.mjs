import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'

const base = 'http://127.0.0.1:5173/'
const output = path.resolve('../.work')
await fs.mkdir(output, { recursive: true })

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
})
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
  permissions: ['clipboard-read', 'clipboard-write'],
})
const page = await context.newPage()
const consoleErrors = []
const failedResponses = []

function watch(target, prefix = '') {
  target.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`${prefix}${message.text()}`)
  })
  target.on('pageerror', (error) => consoleErrors.push(`${prefix}${error.message}`))
  target.on('response', (response) => {
    if (response.status() >= 400) failedResponses.push(`${prefix}${response.status()} ${response.url()}`)
  })
}
watch(page)

async function loaded(target = page) {
  await target.waitForSelector('.planet-row')
  await target.waitForFunction(() => !document.querySelector('.chart-state'))
}

async function setDate({ era = 'ce', year, month, day }) {
  await page.locator('.era-field select').selectOption(era)
  await page.locator('.year-field input').fill(String(year))
  await page.locator('.date-form-grid .field').nth(2).locator('select').selectOption(String(month))
  await page.locator('.date-form-grid .field').nth(3).locator('select').selectOption(String(day))
  await page.getByRole('button', { name: '生成星盘', exact: true }).click()
  await loaded()
}

async function openCalendar(target = page) {
  await target.getByRole('button', { name: '打开日历选择日期', exact: true }).click()
  await target.getByRole('dialog', { name: '选择日期' }).waitFor()
}

async function closeWithEscape() {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '打开日历选择日期')
}

async function unit(name) {
  await page.getByRole('button', { name: `切换为逐${name}跳转`, exact: true }).click()
}

async function shift(name) {
  await page.getByRole('button', { name: `下一${name}`, exact: true }).click()
}

async function currentDate(text) {
  await page.waitForFunction((expected) => document.querySelector('.current-date strong')?.textContent === expected, text)
}

async function currentTime(text) {
  await page.waitForFunction((expected) => document.querySelector('.current-date span')?.textContent === expected, text)
}

try {
  await page.goto(`${base}?year=2024&month=2&day=1&hour=0&minute=0`, { waitUntil: 'networkidle' })
  await loaded()

  await openCalendar()
  await closeWithEscape()
  await openCalendar()
  await page.locator('.calendar-backdrop').click({ position: { x: 4, y: 4 } })
  await page.getByRole('dialog').waitFor({ state: 'detached' })

  await openCalendar()
  await page.getByRole('combobox', { name: '日历年份' }).selectOption('2024')
  await page.getByRole('combobox', { name: '日历月份' }).selectOption('2')
  await page.screenshot({ path: path.join(output, 'verified-calendar-desktop.png') })
  await page.getByRole('dialog').getByRole('button', { name: '公元 2024 年 2 月 29 日', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await currentDate('公元 2024 年 2 月 29 日')

  if (await page.locator('.planet-row').count() !== 11) throw new Error('天体列表不是 11 项')
  const columnStyle = await page.locator('.data-column').evaluate((element) => {
    const style = getComputedStyle(element)
    return { position: style.position, overflowY: style.overflowY, height: style.height }
  })
  if (columnStyle.position !== 'static' || columnStyle.overflowY !== 'visible') {
    throw new Error(`桌面右栏仍在内部滚动：${JSON.stringify(columnStyle)}`)
  }
  await page.locator('.planet-row').filter({ hasText: '冥王星' }).click()
  await page.getByRole('heading', { name: /冥王星 Pluto/ }).waitFor()
  await page.locator('.planet-row').first().click()

  await unit('时')
  await shift('时')
  await currentTime('01:00 GMT')
  await page.getByText('黄经由相邻每日 00:00 GMT 记录线性插值；顺逆行状态沿用当日。', { exact: true }).waitFor()
  await unit('分')
  await shift('分')
  await currentTime('01:01 GMT')
  let params = new URL(page.url()).searchParams
  if (params.get('hour') !== '1' || params.get('minute') !== '1') throw new Error(`时分 URL 同步失败：${page.url()}`)

  await unit('日')
  await shift('日')
  await currentDate('公元 2024 年 3 月 1 日')
  await currentTime('01:01 GMT')
  await unit('月')
  await shift('月')
  await currentDate('公元 2024 年 4 月 1 日')
  await unit('年')
  await shift('年')
  await currentDate('公元 2025 年 4 月 1 日')

  await setDate({ year: 2024, month: 1, day: 31 })
  await unit('月')
  await shift('月')
  await currentDate('公元 2024 年 2 月 29 日')
  await unit('年')
  await shift('年')
  await currentDate('公元 2025 年 2 月 28 日')
  await currentTime('01:01 GMT')

  await page.getByRole('button', { name: '复制日期链接', exact: true }).click()
  await page.getByText('日期链接已复制', { exact: true }).waitFor()
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  params = new URL(clipboard).searchParams
  if (params.get('year') !== '2025' || params.get('month') !== '2' || params.get('day') !== '28' || params.get('hour') !== '1' || params.get('minute') !== '1') {
    throw new Error(`复制链接缺少完整时分：${clipboard}`)
  }
  await page.getByRole('button', { name: '关闭提示' }).click()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出星盘', exact: true }).click()
  const download = await downloadPromise
  if (download.suggestedFilename() !== 'khaldea-2025-02-28-01-01.png') throw new Error(`导出文件名缺少时分：${download.suggestedFilename()}`)
  const downloadPath = path.join(output, 'verified-interpolated-chart.png')
  await download.saveAs(downloadPath)
  const downloadStat = await fs.stat(downloadPath)
  if (downloadStat.size < 10000) throw new Error('时分插值 PNG 导出异常')

  await setDate({ year: 1582, month: 10, day: 4 })
  await openCalendar()
  const gapDays = page.getByRole('dialog').locator('.calendar-day:disabled')
  if (await gapDays.count() !== 10) throw new Error('1582 年 10 月历法空档未完整禁用')
  await closeWithEscape()
  await setDate({ era: 'bce', year: 600, month: 1, day: 1 })
  await openCalendar()
  if (await page.getByRole('combobox', { name: '日历年份' }).inputValue() !== '-600') throw new Error('公元前日历年份错误')
  await page.getByRole('dialog').getByRole('button', { name: '公元前 600 年 1 月 1 日', exact: true }).click()
  await currentDate('公元前 600 年 1 月 1 日')

  await setDate({ year: 2024, month: 2, day: 29 })
  await page.locator('.planet-row').first().click()
  await page.screenshot({ path: path.join(output, 'verified-updates-desktop.png'), fullPage: true })

  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const mobilePage = await mobile.newPage()
  watch(mobilePage, 'mobile: ')
  await mobilePage.goto(`${base}?year=2024&month=2&day=29&hour=1&minute=1`, { waitUntil: 'networkidle' })
  await loaded(mobilePage)
  const mobileMetrics = await mobilePage.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    unitCount: document.querySelectorAll('.time-unit-switch button').length,
    unitHeights: [...document.querySelectorAll('.time-unit-switch button')].map((item) => item.getBoundingClientRect().height),
  }))
  if (mobileMetrics.scrollWidth > mobileMetrics.width) throw new Error(`手机端横向溢出：${JSON.stringify(mobileMetrics)}`)
  if (mobileMetrics.unitCount !== 5 || mobileMetrics.unitHeights.some((height) => height < 44)) throw new Error(`手机五档控件异常：${JSON.stringify(mobileMetrics)}`)
  await openCalendar(mobilePage)
  const calendarBounds = await mobilePage.locator('.calendar-dialog').boundingBox()
  if (!calendarBounds || calendarBounds.x < 0 || calendarBounds.x + calendarBounds.width > 375 || calendarBounds.y < 0 || calendarBounds.y + calendarBounds.height > 812) {
    throw new Error(`手机日历超出视口：${JSON.stringify(calendarBounds)}`)
  }
  await mobilePage.screenshot({ path: path.join(output, 'verified-calendar-mobile.png') })
  await mobilePage.getByRole('button', { name: '关闭日历', exact: true }).click()
  await mobilePage.screenshot({ path: path.join(output, 'verified-updates-mobile.png'), fullPage: true })
  await mobile.close()

  if (consoleErrors.length || failedResponses.length) {
    throw new Error(`浏览器错误：${JSON.stringify({ consoleErrors, failedResponses })}`)
  }

  console.log(JSON.stringify({
    status: 'passed',
    interactions: [
      '日历选择与焦点恢复', 'Escape 关闭', '遮罩关闭', '11 天体完整展示', '冥王星点选',
      '逐时与逐分插值', '逐日逐月逐年跳转', '月末与闰日校正', '完整时分链接', '时分 PNG 导出',
      '1582 历法空档禁用', '公元前日历', '手机日历与五档控件',
    ],
    columnStyle,
    mobileMetrics,
    downloadBytes: downloadStat.size,
    consoleErrors,
    failedResponses,
  }, null, 2))
} finally {
  await browser.close()
}
