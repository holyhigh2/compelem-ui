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

/** 不绑定 month 的日历：由组件内部维护月份，用于验证年月面板跳转 */
const createFreeCalendar = async () => {
  const el = document.createElement('ce-calendar') as any
  el.setAttribute('value', '2026-11-30')
  el.setAttribute('today', '2026-11-30')
  el.setAttribute('emit-native', '')
  document.body.append(el)
  await flush()
  return el
}

/** 年月面板被 overlay 搬进 body 下的共享容器，直接在全文档找 */
const queryYearMonthPanel = () => document.querySelector('ce-year-month-panel') as any

describe('ce-calendar', () => {
  afterEach(() => {
    document.body.querySelectorAll('ce-calendar').forEach(el => el.remove())
    // .ce-overlay-container 是 Overlay 的模块级单例：整棵清掉会让 BodyEl 指向游离节点
    document.querySelectorAll('.ce-overlay-container .ce-overlay').forEach(el => el.remove())
  })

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

  it('滚轮不切月，也不拦截页面滚动', async () => {
    const el = await createCalendar()
    let monthchange: any
    el.addEventListener('monthchange', (event: CustomEvent) => { monthchange = event.detail })
    const body = el.shadowRoot.querySelector('.ce-calendar-body') as HTMLElement
    const wheel = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })

    body.dispatchEvent(wheel)
    await flush()

    expect(wheel.defaultPrevented).toBe(false)
    expect(monthchange).toBeUndefined()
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

  it('点击头部年月打开年月面板并标记展开态', async () => {
    const el = await createFreeCalendar()

    el.shadowRoot.querySelector('.ce-calendar-title-btn').click()
    await flush()

    const button = el.shadowRoot.querySelector('.ce-calendar-title-btn') as HTMLElement
    expect(el.ymOpen).toBe(true)
    expect(button.getAttribute('aria-expanded')).toBe('true')

    // 年月面板是「单列年列表 + 月份网格」：每行只有 1 个年份格
    const panel = queryYearMonthPanel()
    expect(panel).toBeTruthy()
    expect(panel.shadowRoot.querySelector('.ce-year-month.is-single')).toBeTruthy()
    const row = panel.shadowRoot.querySelector('.ce-date-picker-v-wrapper')
    expect(row.querySelectorAll('.ce-date-picker-year-cell')).toHaveLength(1)
  })

  it('面板选月后切换月份并关闭', async () => {
    const el = await createFreeCalendar()
    let monthchange: any
    el.addEventListener('monthchange', (event: CustomEvent) => { monthchange = event.detail })
    el.shadowRoot.querySelector('.ce-calendar-title-btn').click()
    await flush()

    const panel = queryYearMonthPanel()
    panel.shadowRoot.querySelector('.ce-date-picker-month-cell[data-month="5"]').click()
    await flush()

    expect(monthchange.value).toBe('2026-05')
    expect(el.shadowRoot.querySelector('.ce-calendar-title-btn').textContent.trim()).toBe('2026年05月')
    expect(el.ymOpen).toBe(false)
  })

  it('面板选年保留当前月份、立即更新日历并保持面板打开', async () => {
    const el = await createFreeCalendar()
    let monthchange: any
    el.addEventListener('monthchange', (event: CustomEvent) => { monthchange = event.detail })
    el.shadowRoot.querySelector('.ce-calendar-title-btn').click()
    await flush()

    const panel = queryYearMonthPanel()
    panel.shadowRoot.querySelector('.ce-date-picker-year-cell[data-year="2027"]').click()
    await flush()

    expect(panel.selectedyear).toBe(2027)
    expect(el.selectedYear).toBe('2027')
    expect(monthchange.value).toBe('2027-11')
    expect(el.shadowRoot.querySelector('.ce-calendar-title-btn').textContent.trim()).toBe('2027年11月')
    expect(el.ymOpen).toBe(true)

    el.ymPanel.close()
    await flush()
  })

  it('双击年份区关闭面板', async () => {
    const el = await createFreeCalendar()
    el.shadowRoot.querySelector('.ce-calendar-title-btn').click()
    await flush()

    const panel = queryYearMonthPanel()
    panel.shadowRoot.querySelector('.ce-date-picker-year-container')
      .dispatchEvent(new MouseEvent('dblclick', { bubbles: true, composed: true }))
    await flush()

    expect(el.ymOpen).toBe(false)
  })

  it('年月面板收起为 0 高度时不收缩虚拟行缓存', async () => {
    const el = await createFreeCalendar()
    el.shadowRoot.querySelector('.ce-calendar-title-btn').click()
    await flush()

    const panel = queryYearMonthPanel()
    let height = 240
    Object.defineProperty(panel.renderRoot, 'offsetHeight', { configurable: true, get: () => height })
    panel.onResize()
    await flush()

    const rowCount = panel.shadowRoot.querySelectorAll('.ce-date-picker-v-wrapper').length
    expect(rowCount).toBeGreaterThan(6)
    expect(panel.vCachedRows).toBe(rowCount)

    // 浮层 display:none 收起时 ResizeObserver 回报 0，不应裁剪虚拟行与已填充内容
    height = 0
    panel.onResize()
    await flush()

    expect(panel.vCachedRows).toBe(rowCount)
    expect(panel.shadowRoot.querySelectorAll('.ce-date-picker-v-wrapper')).toHaveLength(rowCount)
  })

  it('首次挂载时为 0 高度的面板可见后按真实高度补全虚拟行缓存', async () => {
    const el = await createFreeCalendar()
    el.shadowRoot.querySelector('.ce-calendar-title-btn').click()
    await flush()

    const panel = queryYearMonthPanel()
    // 面板在浮层首次打开前处于未挂载/0 高度，mount 会算成 vCachedRows=6
    panel.updateV(131, 0)
    await flush()
    expect(panel.vCachedRows).toBe(6)
    expect(panel.vViewRows).toBe(0)

    // 挂载到 body 后第一次可见：@resize 的首次回调会被跳过，需主动按 240 高度同步
    panel.__syncVisibleSize(240)
    await flush()
    expect(panel.vViewRows).toBe(8)
    expect(panel.vCachedRows).toBe(14)
    expect(panel.shadowRoot.querySelectorAll('.ce-date-picker-v-wrapper')).toHaveLength(14)
  })
})
