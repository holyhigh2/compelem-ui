import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-calendar'
import '../.generated/entries/ce-button'
import '../.generated/entries/ce-icon'

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 30))
}

const createCalendar = async () => {
  const el = document.createElement('ce-calendar') as any
  el.setAttribute('month', '2026-11')
  el.setAttribute('value', '2026-11-30')
  el.setAttribute('today', '2026-11-30')
  el.setAttribute('emit-native', '')
  document.body.append(el)
  await flush()
  return el
}

describe('ce-calendar', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('固定周一开头并渲染完整六周日期', async () => {
    const el = await createCalendar()
    const cells = [...el.shadowRoot.querySelectorAll('.ce-calendar-cell')] as HTMLElement[]

    expect(cells).toHaveLength(42)
    expect(cells.slice(0, 7).map(cell => cell.getAttribute('aria-label'))).toEqual([
      '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01',
    ])
    expect(cells[35].classList.contains('is-today')).toBe(true)
    expect(cells[35].getAttribute('aria-selected')).toBe('true')
  })

  it('跨日事件按日期续接且只在开始日显示标题', async () => {
    const el = await createCalendar()
    el.events = [{ id: 1, startDate: '2026-11-12', endDate: '2026-11-14', label: '联调' }]
    await flush()

    const events = [...el.shadowRoot.querySelectorAll('.ce-calendar-event')] as HTMLElement[]
    expect(events).toHaveLength(3)
    expect(events.map(event => event.closest('.ce-calendar-cell')?.getAttribute('aria-label'))).toEqual([
      '2026-11-12', '2026-11-13', '2026-11-14',
    ])
    expect(events.map(event => event.textContent?.trim())).toEqual(['联调', '', ''])
    expect(events[2].classList.contains('is-end')).toBe(true)
  })

  it('点击日期发出选中与日期事件', async () => {
    const el = await createCalendar()
    let change: any
    let dayclick: any
    el.addEventListener('change', (event: CustomEvent) => { change = event.detail })
    el.addEventListener('dayclick', (event: CustomEvent) => { dayclick = event.detail })

    el.shadowRoot.querySelector('[aria-label="2026-11-03"]').click()

    expect(change.value).toBe('2026-11-03')
    expect(dayclick.day.date).toBe('2026-11-03')
    expect(el.value).toBe('2026-11-03')
  })

  it('任务条点击不触发日期新建事件', async () => {
    const el = await createCalendar()
    el.events = [{ id: 1, startDate: '2026-11-12', endDate: '2026-11-14', label: '联调', data: { id: 9 } }]
    await flush()
    let eventclick: any
    let dayclick: any
    el.addEventListener('eventclick', (event: CustomEvent) => { eventclick = event.detail })
    el.addEventListener('dayclick', (event: CustomEvent) => { dayclick = event.detail })

    el.shadowRoot.querySelector('.ce-calendar-event').click()

    expect(eventclick.event.data).toEqual({ id: 9 })
    expect(eventclick.date).toBe('2026-11-12')
    expect(dayclick).toBeUndefined()
  })

  it('超过显示上限时提供更多事件入口', async () => {
    const el = await createCalendar()
    el.maxEvents = 1
    el.events = [
      { id: 1, startDate: '2026-11-03', label: '任务一' },
      { id: 2, startDate: '2026-11-03', label: '任务二' },
    ]
    await flush()
    let daymore: any
    el.addEventListener('daymore', (event: CustomEvent) => { daymore = event.detail })

    el.shadowRoot.querySelector('.ce-calendar-more').click()

    expect(daymore.day.date).toBe('2026-11-03')
    expect(daymore.events).toHaveLength(2)
  })

  it('方向键跨月时更新月份并聚焦目标日期', async () => {
    const el = await createCalendar()
    let monthchange: any
    el.addEventListener('monthchange', (event: CustomEvent) => { monthchange = event.detail })
    const cell = el.shadowRoot.querySelector('[aria-label="2026-11-30"]') as HTMLElement
    cell.focus()
    cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()

    expect(monthchange.value).toBe('2026-12')
    expect(el.shadowRoot.activeElement?.getAttribute('aria-label')).toBe('2026-12-01')
  })

  it('跨日事件按周固定泳道，前序事件结束后不下移', async () => {
    const el = await createCalendar()
    el.maxEvents = 5
    el.events = [
      { id: 'b', startDate: '2026-11-30', endDate: '2026-12-01', label: '短任务' },
      { id: 'a', startDate: '2026-12-01', endDate: '2026-12-05', label: '长任务' },
    ]
    await flush()

    // 11/30 起跑两行：短任务泳道 0，长任务泳道 1
    const edge = el.shadowRoot.querySelector('[aria-label="2026-12-01"]') as HTMLElement
    const edgeRows = [...edge.querySelectorAll('.ce-calendar-event')] as HTMLElement[]
    expect(edgeRows).toHaveLength(2)
    expect(edgeRows.every(node => !node.getAttribute('style')?.includes('margin-top'))).toBe(true)

    // 12/02：短任务已结束，泳道 0 留空，长任务必须保持第 2 行（不能被顶上去）
    const cell = el.shadowRoot.querySelector('[aria-label="2026-12-02"]') as HTMLElement
    const rows = [...cell.querySelectorAll('.ce-calendar-event')] as HTMLElement[]
    expect(rows).toHaveLength(1)
    expect(rows[0].getAttribute('aria-label')).toContain('长任务')
    expect(rows[0].getAttribute('style')).toMatch(/--ce-calendar-lane-gap:\s*1/)
  })

  it('单日截断后仍按泳道保留占位', async () => {
    const el = await createCalendar()
    el.maxEvents = 1
    el.events = [
      { id: 'b', startDate: '2026-11-30', endDate: '2026-12-01', label: '短任务' },
      { id: 'a', startDate: '2026-12-01', endDate: '2026-12-05', label: '长任务' },
    ]
    await flush()

    // 12/01 两条重叠，只显示泳道 0，另一条折成 +1
    const first = el.shadowRoot.querySelector('[aria-label="2026-12-01"]') as HTMLElement
    expect(first.querySelectorAll('.ce-calendar-event')).toHaveLength(1)
    expect(first.querySelector('.ce-calendar-more')?.textContent?.trim()).toBe('+1')

    // 12/02 只剩长任务，仍占泳道 1，不能因为前面空了就贴到第一行
    const cell = el.shadowRoot.querySelector('[aria-label="2026-12-02"]') as HTMLElement
    const event = cell.querySelector('.ce-calendar-event') as HTMLElement
    expect(event.getAttribute('aria-label')).toContain('长任务')
    expect(event.getAttribute('style')).toMatch(/--ce-calendar-lane-gap:\s*1/)
  })

  it('wheel-nav=false 时不拦截滚轮，页面可正常滚动', async () => {
    const el = await createCalendar()
    el.wheelNav = false
    const body = el.shadowRoot.querySelector('.ce-calendar-body') as HTMLElement
    const wheel = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })

    body.dispatchEvent(wheel)

    expect(wheel.defaultPrevented).toBe(false)
  })

  it('wheel-nav 开启时滚轮切月并阻止默认滚动', async () => {
    const el = await createCalendar()
    let monthchange: any
    el.addEventListener('monthchange', (event: CustomEvent) => { monthchange = event.detail })
    const body = el.shadowRoot.querySelector('.ce-calendar-body') as HTMLElement
    const wheel = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })

    body.dispatchEvent(wheel)
    await flush()

    expect(wheel.defaultPrevented).toBe(true)
    expect(monthchange.value).toBe('2026-12')
  })

  it('禁用日期不响应点击', async () => {
    const el = await createCalendar()
    el.min = '2026-11-04'
    await flush()
    let dayclick: any
    el.addEventListener('dayclick', (event: CustomEvent) => { dayclick = event.detail })
    const cell = el.shadowRoot.querySelector('[aria-label="2026-11-03"]') as HTMLElement

    cell.click()

    expect(cell.getAttribute('aria-disabled')).toBe('true')
    expect(dayclick).toBeUndefined()
    expect(el.value).toBe('2026-11-30')
  })
})
