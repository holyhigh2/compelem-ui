import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-input-date'
import '../.generated/entries/ce-timer-picker'

const flush = async (times = 8) => {
  for (let i = 0; i < times; i++) await new Promise(resolve => setTimeout(resolve, 25))
}

function mount(items: any[]) {
  const el = document.createElement('ce-menu') as any
  el.setAttribute('emit-native', '')
  el.setAttribute('inline', '')
  el.items = items
  document.body.append(el)
  return el
}

const liOf = (menu: any, key: string) =>
  menu.renderRoot.querySelector(`li.ce-menu__item[data-key="${key}"]`) as HTMLElement

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-menu 整行点击热区（extra）', () => {
  it('点击 extra 展示型内容（计数文本）会触发 select', async () => {
    const menu = mount([{ key: 'recent', text: '最近访问', extra: '4' }])
    await flush()

    const selects: any[] = []
    menu.addEventListener('select', (e: CustomEvent) => selects.push(e.detail))

    const li = liOf(menu, 'recent')
    const cell = li.querySelector('.ce-menu__cell--extra') as HTMLElement
    expect(cell.textContent).toContain('4')

    // 点计数所在区域（包含内部文本节点），应等同点行
    cell.click()
    await flush()
    expect(selects.map(s => s.key)).toEqual(['recent'])
  })

  it('extra 里的交互控件自行消费点击：不选中行、也不冒泡给宿主', async () => {
    const menu = mount([
      { key: 'edit', text: '编辑', extra: '<input class="probe" type="text" />' }
    ])
    await flush()

    const selects: any[] = []
    const hostClicks: any[] = []
    menu.addEventListener('select', (e: CustomEvent) => selects.push(e.detail))
    menu.addEventListener('click', (e: Event) => hostClicks.push(e))

    const input = liOf(menu, 'edit').querySelector('input.probe') as HTMLInputElement
    input.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await flush()

    expect(selects).toHaveLength(0)
    expect(hostClicks).toHaveLength(0)
  })

  it('[data-menu-extra-stop] 可显式声明拦截行点击', async () => {
    const menu = mount([
      { key: 'custom', text: '自定义', extra: '<span class="stop" data-menu-extra-stop>操作</span>' }
    ])
    await flush()

    const selects: any[] = []
    menu.addEventListener('select', (e: CustomEvent) => selects.push(e.detail))

    const stop = liOf(menu, 'custom').querySelector('.stop') as HTMLElement
    stop.click()
    await flush()
    expect(selects).toHaveLength(0)

    // 同一 extra 区域里的其他展示部分仍可触发选中
    const cell = liOf(menu, 'custom').querySelector('.ce-menu__cell--extra') as HTMLElement
    cell.click()
    await flush()
    expect(selects.map(s => s.key)).toEqual(['custom'])
  })

  it('extra 里的 ce-input-date / ce-timer-picker 点击不触发行 select', async () => {
    const menu = mount([
      { key: 'd', text: '日期', extra: '<ce-input-date class="probe-date"></ce-input-date>' },
      { key: 't', text: '时间', extra: '<ce-timer-picker class="probe-time"></ce-timer-picker>' },
    ])
    await flush()

    const selects: any[] = []
    menu.addEventListener('select', (e: CustomEvent) => selects.push(e.detail))

    for (const [key, sel] of [['d', '.probe-date'], ['t', '.probe-time']] as const) {
      const el = liOf(menu, key).querySelector(sel) as HTMLElement
      expect(el).toBeTruthy()
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
      await flush()
    }
    expect(selects).toHaveLength(0)
  })

  it('命中点必须落在 extra 格内：行级 role 不把整行点击误判成交互控件', async () => {
    // checkMode 行的 li 带 role=menuitemcheckbox（在白名单里），
    // 旧写法 closest 会越过 extra 命中 li，把展示型 extra 的点击也拦截掉
    const menu = mount([{ key: 'c', text: '多选', extra: '7', checkMode: 'checkbox' }])
    await flush()

    const hostClicks: any[] = []
    menu.addEventListener('click', (e: Event) => hostClicks.push(e))

    const cell = liOf(menu, 'c').querySelector('.ce-menu__cell--extra') as HTMLElement
    cell.click()
    await flush()
    expect(hostClicks).toHaveLength(1)

    // 同一行 extra 内真正的交互控件仍被拦截
    const menu2 = mount([{ key: 'c2', text: '多选', extra: '<input class="probe" />', checkMode: 'checkbox' }])
    await flush()
    const hostClicks2: any[] = []
    menu2.addEventListener('click', (e: Event) => hostClicks2.push(e))
    const input = liOf(menu2, 'c2').querySelector('input.probe') as HTMLElement
    input.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await flush()
    expect(hostClicks2).toHaveLength(0)
  })
})
