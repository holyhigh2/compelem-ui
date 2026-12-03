import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const routerMock = vi.hoisted(() => ({
  mode: 'ready' as 'ready' | 'uninitialized' | 'unavailable',
  push: vi.fn()
}))

import { Breadcrumb, type BreadcrumbItem } from '../src/components/nav/breadcrumb/Breadcrumb'
import { Icon } from '../src/components/icons_images/icon/Icon'
import { navigateTo, setNavigator } from '../src/utils/navigation'
import { flush } from './helpers'

for (const [tag, ctor] of [
  ['ce-icon', Icon],
  ['ce-breadcrumb', Breadcrumb],
] as [string, any][]) {
  if (!customElements.get(tag)) customElements.define(tag, ctor)
}

const items: BreadcrumbItem[] = [
  { key: 'home', label: '首页', href: '#home' },
  { key: 'list', label: '组件', to: '/components' },
  { key: 'current', label: '面包屑', href: '#ignored' },
]

function mount(props: Record<string, unknown> = {}) {
  const el = new Breadcrumb({ items, ...props }) as Breadcrumb
  el.setAttribute('emit-native', '')
  document.body.append(el)
  return el
}

const entries = (el: Breadcrumb) => Array.from(el.renderRoot!.querySelectorAll<HTMLLIElement>('li'))
const links = (el: Breadcrumb) => Array.from(el.renderRoot!.querySelectorAll<HTMLAnchorElement>('a'))

beforeEach(() => {
  routerMock.mode = 'ready'
  routerMock.push.mockReset().mockResolvedValue(undefined)
  setNavigator(() => {
    if (routerMock.mode === 'unavailable') throw new Error('no navigator registered')
    if (routerMock.mode === 'uninitialized') return null
    return { push: routerMock.push }
  })
})

afterEach(() => {
  setNavigator(null)
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('ce-breadcrumb 语义与点击', () => {
  it('使用 nav/ol/li，最后启用项为 aria-current=page 且不是链接', async () => {
    const el = mount()
    await flush()
    const list = entries(el)

    expect(el.renderRoot!.getAttribute('aria-label')).toBe('面包屑')
    expect(el.renderRoot!.querySelectorAll('nav > ol > li')).toHaveLength(3)
    expect(list.map(li => li.getAttribute('aria-current'))).toEqual(['false', 'false', 'page'])
    expect(links(el)).toHaveLength(2)
    expect(list[2].querySelector('a')).toBeNull()
    expect(list[2].textContent).toContain('面包屑')
  })

  it('最后项禁用时改以最后启用项为 current，禁用项和 current 均不是链接', async () => {
    const el = mount({ items: [
      { key: 'a', label: '甲', to: '/a' },
      { key: 'b', label: '乙', href: '#b', disabled: true },
    ] })
    await flush()
    const list = entries(el)

    expect(list[0].getAttribute('aria-current')).toBe('page')
    expect(list[0].querySelector('a')).toBeNull()
    expect(list[1].getAttribute('aria-disabled')).toBe('true')
    expect(list[1].querySelector('a')).toBeNull()
    expect(links(el)).toHaveLength(0)
  })

  it('href 使用原生 a 并发送 click payload，不拦截默认导航', async () => {
    const el = mount()
    await flush()
    const details: any[] = []
    el.addEventListener('click', (event: CustomEvent) => {
      if (event.detail) details.push(event.detail)
    })
    // 模拟业务宿主监听原生点击；组件自身不能提前 preventDefault。
    const hostDefault: boolean[] = []
    el.addEventListener('click', (event: MouseEvent) => {
      if (!event.detail) {
        hostDefault.push(event.defaultPrevented)
        event.preventDefault()
      }
    })

    const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true })
    links(el)[0].dispatchEvent(event)

    expect(hostDefault).toEqual([false])
    expect(details).toHaveLength(1)
    expect(details[0]).toMatchObject({ key: 'home', index: 0, item: items[0], event })
    expect(routerMock.push).not.toHaveBeenCalled()
  })

  it('to 提供真实 fallback href，普通左键阻止默认并动态导航', async () => {
    const el = mount()
    await flush()
    const link = links(el)[1]
    expect(link.getAttribute('href')).toBe('/components')
    const details: any[] = []
    el.addEventListener('click', (event: CustomEvent) => {
      if (event.detail) details.push(event.detail)
    })
    const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true })

    link.dispatchEvent(event)
    await flush()

    expect(event.defaultPrevented).toBe(true)
    expect(routerMock.push).toHaveBeenCalledWith('/components')
    expect(details[0]).toMatchObject({ key: 'list', index: 1, item: items[1], event })
  })

  it.each([
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ])('修饰点击或中键不拦截 to：%o', async modifiers => {
    const el = mount()
    await flush()
    const componentPrevented: boolean[] = []
    el.addEventListener('click', (event: MouseEvent) => {
      if (!event.detail) {
        componentPrevented.push(event.defaultPrevented)
        event.preventDefault()
      }
    })
    const event = new MouseEvent('click', {
      bubbles: true, composed: true, cancelable: true, ...modifiers
    })

    links(el)[1].dispatchEvent(event)
    await flush()
    expect(componentPrevented).toEqual([false])
    expect(routerMock.push).not.toHaveBeenCalled()
  })

  it('新窗口链接携带 noopener noreferrer', async () => {
    const el = mount({ items: [
      { label: '外部', href: 'https://example.com', target: '_blank' },
      { label: '当前' },
    ] })
    await flush()
    expect(links(el)[0].rel).toBe('noopener noreferrer')
  })

  it('separator slot 无条件保留，默认图标与分隔符对读屏隐藏', async () => {
    const el = mount()
    const custom = document.createElement('span')
    custom.slot = 'separator'
    custom.textContent = '/'
    el.append(custom)
    await flush()

    const slots = el.renderRoot!.querySelectorAll<HTMLSlotElement>('slot[name="separator"]')
    expect(slots).toHaveLength(2)
    expect(slots[0].assignedElements()).toContain(custom)
    const separators = el.renderRoot!.querySelectorAll('.ce-breadcrumb__separator')
    expect(separators).toHaveLength(2)
    expect(Array.from(separators).every(separator => separator.getAttribute('aria-hidden') === 'true')).toBe(true)
    const icon = separators[1].querySelector('ce-icon')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.querySelector('svg')).not.toBeNull()
  })
})

describe('navigateTo 可选路由', () => {
  it('宿主注册导航器时成功跳转', async () => {
    await expect(navigateTo('/ok')).resolves.toBe(true)
    expect(routerMock.push).toHaveBeenCalledWith('/ok')
  })

  it('导航器未就绪或注册表为空时安全返回 false', async () => {
    routerMock.mode = 'uninitialized'
    await expect(navigateTo('/none')).resolves.toBe(false)
    routerMock.mode = 'unavailable'
    await expect(navigateTo('/none')).resolves.toBe(false)
    setNavigator(null)
    await expect(navigateTo('/none')).resolves.toBe(false)
    expect(routerMock.push).not.toHaveBeenCalled()
  })

  it('导航器可直接注册实例而非工厂', async () => {
    setNavigator({ push: routerMock.push })
    await expect(navigateTo('/direct')).resolves.toBe(true)
    expect(routerMock.push).toHaveBeenCalledWith('/direct')
  })

  it('真实跳转失败不抛异常并返回 false', async () => {
    const error = new Error('navigation aborted')
    routerMock.push.mockRejectedValue(error)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(navigateTo('/failed')).resolves.toBe(false)
    expect(consoleError).toHaveBeenCalledWith("[compelem-ui] navigation failed for '/failed':", error)
  })
})
