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
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(`${message.text()} ${message.location().url}`)
})
page.on('pageerror', (error) => consoleErrors.push(error.message))
page.on('response', (response) => {
  if (response.status() >= 400) failedResponses.push(`${response.status()} ${response.url()}`)
})

async function loaded() {
  await page.waitForSelector('.planet-row')
  await page.waitForFunction(() => !document.querySelector('.chart-state'))
}

async function setDate({ era = 'ce', year, month, day }) {
  await page.locator('.era-field select').selectOption(era)
  await page.locator('.year-field input').fill(String(year))
  await page.locator('.date-form-grid .field').nth(2).locator('select').selectOption(String(month))
  await page.locator('.date-form-grid .field').nth(3).locator('select').selectOption(String(day))
  await page.getByRole('button', { name: '生成星盘', exact: true }).click()
  await loaded()
}

try {
  await page.goto(`${base}?year=2026&month=12&day=27`, { waitUntil: 'networkidle' })
  await loaded()
  await page.locator('.planet-row').first().waitFor()
  if (await page.locator('.planet-row').count() !== 11) throw new Error('天体数量不是 11')
  await page.getByRole('button', { name: /太阳，摩羯座 05°13′33″，顺行/ }).waitFor()
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.chart-svg')).opacity === '1')
  await page.screenshot({ path: path.join(output, 'verified-desktop.png'), fullPage: true })

  await page.locator('.planet-row').nth(5).click()
  await page.getByRole('heading', { name: /火星 Mars/ }).waitFor()
  await page.getByRole('button', { name: '标签', exact: true }).click()
  if (await page.getByRole('button', { name: '标签', exact: true }).getAttribute('aria-pressed') !== 'true') throw new Error('标签切换失败')
  await page.getByRole('button', { name: '轨道', exact: true }).click()
  if (await page.locator('.orbit-lines').count() !== 0) throw new Error('轨道隐藏失败')
  await page.getByRole('button', { name: '轨道', exact: true }).click()
  await page.getByRole('button', { name: '标签', exact: true }).click()
  await page.locator('.planet-marker').nth(2).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('heading', { name: /北交点 North Node/ }).waitFor()

  await setDate({ year: 2024, month: 2, day: 29 })
  await page.getByText('公元 2024 年 2 月 29 日', { exact: true }).waitFor()
  await page.locator('.date-stepper').getByRole('button', { name: '后一天' }).click()
  await page.getByText('公元 2024 年 3 月 1 日', { exact: true }).waitFor()
  await page.getByRole('button', { name: '开始逐日播放', exact: true }).click()
  await page.getByText('公元 2024 年 3 月 2 日', { exact: true }).waitFor({ timeout: 5000 })
  await page.getByRole('button', { name: '暂停逐日播放', exact: true }).click()

  await page.getByRole('button', { name: '复制日期链接', exact: true }).click()
  await page.getByText('日期链接已复制', { exact: true }).waitFor()
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  if (!clipboard.includes('year=2024&month=3&day=2')) throw new Error(`复制链接不正确：${clipboard}`)
  await page.getByRole('button', { name: '关闭提示' }).click()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出星盘', exact: true }).click()
  const download = await downloadPromise
  const downloadPath = path.join(output, 'verified-chart.png')
  await download.saveAs(downloadPath)
  const downloadStat = await fs.stat(downloadPath)
  if (downloadStat.size < 10000) throw new Error('PNG 导出文件异常')

  await page.locator('.year-field input').fill('0')
  await page.getByRole('button', { name: '生成星盘', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: '年份请输入大于 0 的整数' }).waitFor()
  await setDate({ era: 'bce', year: 600, month: 1, day: 1 })
  await page.getByText('公元前 600 年 1 月 1 日', { exact: true }).waitFor()
  await page.getByRole('button', { name: /太阳，摩羯座 05°06′26″，顺行/ }).waitFor()

  await setDate({ year: 1582, month: 10, day: 4 })
  await page.locator('.date-stepper').getByRole('button', { name: '后一天' }).click()
  await page.getByText('公元 1582 年 10 月 15 日', { exact: true }).waitFor()

  const performance = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource')
    return {
      requests: resources.length,
      transferBytes: resources.reduce((sum, item) => sum + (item.transferSize || 0), 0),
      domNodes: document.querySelectorAll('*').length,
    }
  })

  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const mobilePage = await mobile.newPage()
  mobilePage.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`mobile: ${message.text()}`)
  })
  mobilePage.on('pageerror', (error) => consoleErrors.push(`mobile: ${error.message}`))
  mobilePage.on('response', (response) => {
    if (response.status() >= 400) failedResponses.push(`mobile: ${response.status()} ${response.url()}`)
  })
  await mobilePage.goto(`${base}?year=2026&month=12&day=27`, { waitUntil: 'networkidle' })
  await mobilePage.waitForSelector('.planet-row')
  await mobilePage.waitForFunction(() => !document.querySelector('.chart-state'))
  const mobileMetrics = await mobilePage.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    primaryHeight: document.querySelector('.primary-button').getBoundingClientRect().height,
    markerCount: document.querySelectorAll('.planet-marker').length,
  }))
  if (mobileMetrics.scrollWidth > mobileMetrics.width) throw new Error(`手机端横向溢出：${JSON.stringify(mobileMetrics)}`)
  if (mobileMetrics.primaryHeight < 44) throw new Error('手机端按钮触控高度不足')
  await mobilePage.waitForFunction(() => getComputedStyle(document.querySelector('.chart-svg')).opacity === '1')
  await mobilePage.screenshot({ path: path.join(output, 'verified-mobile.png'), fullPage: true })
  await mobile.close()

  if (consoleErrors.length || failedResponses.length) {
    throw new Error(`浏览器错误：${JSON.stringify({ consoleErrors, failedResponses })}`)
  }
  console.log(JSON.stringify({
    status: 'passed',
    interactions: ['天体点选', '键盘选择', '标签开关', '轨道开关', '闰日查询', '前后日期', '逐日播放', '复制链接', 'PNG导出', '表单错误', '公元前日期', '历法切换', '手机布局'],
    performance,
    mobileMetrics,
    downloadBytes: downloadStat.size,
    consoleErrors,
    failedResponses,
  }, null, 2))
} finally {
  await browser.close()
}
