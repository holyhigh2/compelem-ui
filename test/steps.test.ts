import { afterEach, describe, expect, it, vi } from 'vitest'
import { t } from '../src/locale'
import { Icon } from '../src/components/icons_images/icon/Icon'
import { Steps, type StepsItem } from '../src/components/nav/steps/Steps'
import { flush } from './helpers'

for (const [tag, ctor] of [
  ['ce-icon', Icon],
  ['ce-steps', Steps],
] as [string, any][]) {
  if (!customElements.get(tag)) customElements.define(tag, ctor)
}

const items: StepsItem[] = [
  { key: 'a', title: '需求', description: '梳理范围' },
  { key: 'b', title: '设计' },
  { key: 'c', title: '开发' },
  { key: 'd', title: '验收', status: 'error' },
]

function mount(props: Record<string, unknown> = {}) {
  const el = new Steps({ items, ...props }) as Steps
  el.setAttribute('emit-native', '')
  document.body.append(el)
  return el
}

const listItems = (el: Steps) => Array.from(el.renderRoot!.querySelectorAll<HTMLLIElement>('li'))
const buttons = (el: Steps) => Array.from(el.renderRoot!.querySelectorAll<HTMLButtonElement>('button'))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-steps 状态与受控选择', () => {
  it('按 current 推导 wait/process/finish，并保留显式 error', async () => {
    const el = mount({ current: 'b' })
    await flush()

    expect(listItems(el).map(li => li.dataset.status)).toEqual(['finish', 'process', 'wait', 'error'])
    // 状态以图标指示器 + 可访问名称表达：完成/错误显示符号，等待/进行中显示序号。
    expect(listItems(el)[0].querySelector('.ce-steps__indicator ce-icon')).toBeTruthy()
    expect(listItems(el)[3].querySelector('.ce-steps__indicator ce-icon')).toBeTruthy()
    expect(listItems(el)[1].querySelector('.ce-steps__indicator ce-icon')).toBeNull()
    expect(listItems(el)[1].querySelector('.ce-steps__indicator')!.textContent.trim()).toBe('2')
    expect(el.labelOf(items[0], 'finish')).toBe(`需求, ${t('steps.finish')}`)
    expect(el.labelOf(items[3], 'error')).toBe(`验收, ${t('steps.error')}`)
    expect(listItems(el).map(li => li.getAttribute('aria-current'))).toEqual(['false', 'step', 'false', 'false'])
    expect(el.renderRoot!.getAttribute('aria-label')).toBe('步骤')
    expect(el.renderRoot!.querySelectorAll('nav > ol > li')).toHaveLength(4)
    expect(el.renderRoot!.querySelector('button')).toBeNull()
  })

  it('外部更新 current 后同步状态，并替换动态状态图标节点', async () => {
    const el = mount({ current: 'b' })
    await flush()
    const firstIcon = listItems(el)[0].querySelector('ce-icon')

    el.setAttribute('current', 'c')
    await flush()
    expect(listItems(el).map(li => li.dataset.status)).toEqual(['finish', 'finish', 'process', 'error'])
    expect(listItems(el)[0].querySelector('ce-icon')).toBe(firstIcon)

    el.setAttribute('current', 'd')
    await flush()
    expect(listItems(el)[0].querySelector('ce-icon')).toBe(firstIcon)

    el.setAttribute('current', '')
    await flush()
    expect(listItems(el).map(li => li.dataset.status)).toEqual(['wait', 'wait', 'wait', 'error'])
    expect(listItems(el)[0].querySelector('ce-icon')).toBeNull()

    el.setAttribute('current', 'c')
    await flush()
    expect(listItems(el)[0].querySelector('ce-icon')).not.toBeNull()
    expect(listItems(el)[0].querySelector('ce-icon')).not.toBe(firstIcon)
  })

  it('点击发送有序 model/change/select 事件并更新受控 current', async () => {
    const el = mount({ current: 'a', clickable: true })
    await flush()
    const events: string[] = []
    const details: Record<string, any> = {}
    for (const name of ['update:current', 'change', 'select']) {
      el.addEventListener(name, (event: CustomEvent) => {
        events.push(name)
        details[name] = event.detail
      })
    }

    buttons(el)[1].click()
    await flush()

    expect(events).toEqual(['update:current', 'change', 'select'])
    expect(details['update:current']).toEqual({ value: 'b' })
    expect(details.change).toEqual({ value: 'b', item: items[1], index: 1 })
    expect(details.select).toEqual({ key: 'b', item: items[1], index: 1 })
    expect(el.current).toBe('b')
    expect(listItems(el)[1].getAttribute('aria-current')).toBe('step')
  })

  it('当前项点击不发送事件', async () => {
    const el = mount({ current: 'b', clickable: true })
    await flush()
    const listener = vi.fn()
    for (const name of ['update:current', 'change', 'select']) el.addEventListener(name, listener)

    buttons(el)[1].click()
    await flush()
    expect(listener).not.toHaveBeenCalled()
    expect(el.current).toBe('b')
  })

  it('禁用项不可聚焦、点击或键盘选择', async () => {
    const disabledItems = [items[0], { ...items[1], disabled: true }, items[2]]
    const el = mount({ items: disabledItems, current: 'a', clickable: true })
    await flush()
    const listener = vi.fn()
    for (const name of ['update:current', 'change', 'select']) el.addEventListener(name, listener)
    const disabled = buttons(el)[1]

    expect(disabled.disabled).toBe(true)
    expect(disabled.tabIndex).toBe(-1)
    expect(listItems(el)[1].getAttribute('aria-disabled')).toBe('true')
    disabled.click()
    await flush()
    expect(listener).not.toHaveBeenCalled()
    expect(el.current).toBe('a')
  })

  it('roving tabindex 优先当前启用项，无 current 时使用首个启用项', async () => {
    const el = mount({ current: 'b', clickable: true })
    await flush()
    expect(buttons(el).map(button => button.tabIndex)).toEqual([-1, 0, -1, -1])

    el.setAttribute('current', '')
    await flush()
    expect(buttons(el).map(button => button.tabIndex)).toEqual([0, -1, -1, -1])
  })

  it('方向键跳过禁用项并选择，Home/End 与上下方向键均可用', async () => {
    const keyboardItems = [items[0], { ...items[1], disabled: true }, items[2]]
    const el = mount({ items: keyboardItems, current: 'a', clickable: true })
    await flush()
    const selected: Array<string | number> = []
    el.addEventListener('select', (event: CustomEvent) => selected.push(event.detail.key))

    buttons(el)[0].focus()
    buttons(el)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    await flush()
    expect(el.current).toBe('c')
    expect(el.shadowRoot!.activeElement).toBe(buttons(el)[2])

    buttons(el)[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await flush()
    expect(el.current).toBe('a')

    buttons(el)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
    await flush()
    expect(el.current).toBe('c')

    buttons(el)[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }))
    await flush()
    expect(el.current).toBe('a')

    buttons(el)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flush()
    expect(el.current).toBe('c')

    buttons(el)[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    await flush()
    expect(el.current).toBe('a')
    expect(selected).toEqual(['c', 'a', 'c', 'a', 'c', 'a'])
  })
})
