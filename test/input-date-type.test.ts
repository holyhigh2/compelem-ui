import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-input-date'
import '../.generated/entries/ce-date-picker'
import '../.generated/entries/ce-input-mask'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-card'
import '../.generated/entries/ce-button'
import '../.generated/entries/ce-divider'
import '../.generated/entries/ce-overlay'
import { nextFrame } from './helpers'

const flush = async (times = 3) => {
  for (let i = 0; i < times; i++) await nextFrame()
}

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as any
}

/**
 * type 只改显示粒度，值必须按粒度落库：
 * 日历面板选中的永远是一个完整日期，__setValue 负责截断到 year/month/week。
 */
describe('ce-input-date 的 type 粒度', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('year：显示与选中值都只到年', async () => {
    const el = mount(`<ce-input-date type="year" value="2025"></ce-input-date>`)
    await flush()
    expect(el.__innerValue).toBe('2025')

    el.onChange({ value: '2026-05-08' })
    await flush()
    // value 是受控 prop，只有宿主回写才变；组件内部落值在 __innerValue
    expect(el.__innerValue).toBe('2026')
  })

  it('month：显示与选中值都只到月', async () => {
    const el = mount(`<ce-input-date type="month" value="2025/03"></ce-input-date>`)
    await flush()
    expect(el.__innerValue).toBe('2025/03')

    el.onChange({ value: '2026-05-08' })
    await flush()
    expect(el.__innerValue).toBe('2026/05')
  })

  it('week：显示与选中值都是 ISO 周', async () => {
    const el = mount(`<ce-input-date type="week"></ce-input-date>`)
    await flush()

    el.onChange({ value: '2026-12-10' })
    await flush()
    expect(el.__innerValue).toBe('2026-W50')

    // 外部赋值：原样显示，并把面板定位回该周周一
    el.value = '2026-W10'
    await flush()
    expect(el.__innerValue).toBe('2026-W10')
    expect(el.selectedDate).toBe('2026-03-02')
  })

  it('date：截断逻辑不影响原有完整日期', async () => {
    const el = mount(`<ce-input-date value="2025/06/15"></ce-input-date>`)
    await flush()
    el.onChange({ value: '2026-05-08' })
    await flush()
    expect(el.__innerValue).toBe('2026/05/08')
  })
})

describe('ce-date-picker 的 type 粒度', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('year：值格式为 yyyy，选年即提交', async () => {
    const el = mount(`<ce-date-picker type="year" value="2025"></ce-date-picker>`)
    await flush()
    expect(el.valuePattern).toBe('yyyy')

    el.onYearMonthChange({ value: '2026', type: 'y' })
    await flush()
    expect(el.value).toBe('2026')
    expect(el.selectedDate).toBe('2026-01-01')
  })

  it('month：值格式为 yyyy-MM，选年只切上下文、选月才提交', async () => {
    const el = mount(`<ce-date-picker type="month" value="2025-03"></ce-date-picker>`)
    await flush()
    expect(el.valuePattern).toBe('yyyy-MM')

    el.onYearMonthChange({ value: '2026-03', type: 'y' })
    await flush()
    expect(el.value).toBe('2025-03')
    expect(el.renderDateObj.y).toBe(2026)

    el.onYearMonthChange({ value: '2026-07', type: 'm' })
    await flush()
    expect(el.value).toBe('2026-07')
    expect(el.selectedDate).toBe('2026-07-01')
  })

  it('date：仍按 pattern 输出完整日期', async () => {
    const el = mount(`<ce-date-picker pattern="yyyy/MM/dd" value="2025/06/15"></ce-date-picker>`)
    await flush()
    expect(el.valuePattern).toBe('yyyy/MM/dd')
  })
})
