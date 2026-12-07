import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-tooltip'

const flush = async (times = 6) => {
  for (let i = 0; i < times; i++) await new Promise(resolve => setTimeout(resolve, 20))
}

function mount(props: Record<string, any>) {
  const el = document.createElement('ce-menu') as any
  el.setAttribute('emit-native', '')
  Object.assign(el, props)
  document.body.append(el)
  return el
}

const item = (menu: any, key: string) => menu.renderRoot.querySelector(`li[data-key="${key}"]`) as HTMLElement

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-menu 导航模式', () => {
  it('默认仍为垂直命令菜单，分组标题不可交互', async () => {
    const menu = mount({ items: [{ text: '命令' }, { section: '分组' }, { text: '其他' }] })
    await flush()

    expect(menu.renderRoot.classList.contains('is-vertical')).toBe(true)
    expect(menu.renderRoot.querySelector('ul').getAttribute('role')).toBe('menu')
    expect(menu.renderRoot.querySelector('li.ce-menu__item').getAttribute('role')).toBe('menuitem')
    expect(menu.renderRoot.querySelector('li.is-section').getAttribute('role')).toBe('presentation')
    expect(menu.renderRoot.querySelector('li.is-section .ce-menu__label')!.textContent).toBe('分组')
  })

  it('activeKey 同步选中态与 aria-current，分组不参与选择', async () => {
    const menu = mount({
      inline: true,
      navigation: true,
      ariaLabel: '主导航',
      activeKey: 'a',
      items: [{ section: '工作空间' }, { key: 'a', text: '甲' }, { key: 'b', text: '乙' }]
    })
    await flush()

    expect(menu.renderRoot.getAttribute('role')).toBe('navigation')
    expect(menu.renderRoot.getAttribute('aria-label')).toBe('主导航')
    expect(item(menu, 'a').classList.contains('is-selected')).toBe(true)
    expect(item(menu, 'a').getAttribute('aria-current')).toBe('page')
    expect(menu.renderRoot.querySelector('li.is-section').classList.contains('is-selected')).toBe(false)

    menu.focusFirst()
    expect(menu.shadowRoot!.activeElement).toBe(item(menu, 'a'))

    menu.activeKey = 'b'
    await flush()
    expect(item(menu, 'a').classList.contains('is-selected')).toBe(false)
    expect(item(menu, 'a').getAttribute('aria-current')).toBe('false')
    expect(item(menu, 'b').classList.contains('is-selected')).toBe(true)
    expect(item(menu, 'b').getAttribute('aria-current')).toBe('page')
  })

  it('点击内部文字按稳定 key 派发一次 select，禁用项不派发', async () => {
    const menu = mount({
      inline: true,
      navigation: true,
      activeKey: 'a',
      items: [{ key: 'a', text: '甲' }, { key: 'b', text: '乙' }, { key: 'c', text: '丙', disabled: true }]
    })
    await flush()
    const selects: any[] = []
    menu.addEventListener('select', (event: CustomEvent) => selects.push(event.detail))

    item(menu, 'b').querySelector('.ce-menu__label')!.click()
    item(menu, 'c').click()
    await flush()

    expect(selects).toHaveLength(1)
    expect(selects[0].key).toBe('b')
    expect(selects[0].item.text).toBe('乙')
    expect(item(menu, 'a').classList.contains('is-selected')).toBe(true)
  })

  it('水平菜单使用左右方向键，并跳过分组和禁用项', async () => {
    const menu = mount({
      inline: true,
      navigation: true,
      vertical: false,
      activeKey: 'a',
      items: [{ section: '分组' }, { key: 'a', text: '甲' }, { key: 'x', text: '禁用', disabled: true }, { key: 'b', text: '乙' }]
    })
    await flush()

    expect(menu.renderRoot.classList.contains('is-horizontal')).toBe(true)
    expect(menu.renderRoot.querySelector('ul')!.getAttribute('aria-orientation')).toBe('horizontal')
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    item(menu, 'a').dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(item(menu, 'b').classList.contains('is-active')).toBe(true)
    expect(menu.shadowRoot!.activeElement).toBe(item(menu, 'b'))
  })

  it('收缩态移除根层最小宽度，保留可访问名称并提供完整文字提示', async () => {
    const menu = mount({
      inline: true,
      navigation: true,
      collapsed: true,
      items: [
        { section: '工作空间' },
        { key: 'a', text: '管理驾驶舱', icon: '▦' },
        { key: 'b', text: '年度计划', icon: '◎', tooltip: '年度计划（自定义提示）' }
      ]
    })
    await flush()

    expect(menu.renderRoot.classList.contains('is-collapsed')).toBe(true)
    expect(menu.renderRoot.querySelector('ul.ce-menu__list--root').style.minWidth).toBe('0px')
    expect(item(menu, 'a').getAttribute('aria-label')).toBe('管理驾驶舱')
    expect(item(menu, 'b').getAttribute('aria-label')).toBe('年度计划（自定义提示）')
    const tips = Array.from(document.querySelectorAll('ce-tooltip')) as any[]
    expect(tips.map(tip => tip.content)).toEqual(['管理驾驶舱', '年度计划（自定义提示）'])

    menu.collapsed = false
    await flush()
    expect(menu.renderRoot.classList.contains('is-collapsed')).toBe(false)
    expect(item(menu, 'a').getAttribute('aria-label')).toBe('')
    expect((document.querySelector('ce-tooltip') as any).disabled).toBe(true)

    menu.collapsed = true
    await flush()
    expect((document.querySelector('ce-tooltip') as any).disabled).toBe(false)
    expect((document.querySelector('ce-tooltip') as any).content).toBe('管理驾驶舱')
  })

  it('收缩态连续收起分组与列宽，并保留组间间距', async () => {
    const menu = mount({
      inline: true,
      collapsed: true,
      items: [
        { section: '工作空间' },
        { key: 'a', text: '管理驾驶舱' },
        { key: 'b', text: '年度计划' },
        { section: '系统' },
        { key: 'c', text: '基础设置' }
      ]
    })
    menu.style.setProperty('--menu-item-gap', '4px')
    await flush()

    const section = menu.renderRoot.querySelectorAll('li.is-section')[1]
    const css = [
      ...Array.from(menu.renderRoot.querySelectorAll('style'), node => node.textContent || ''),
      ...Array.from(menu.shadowRoot!.adoptedStyleSheets || [], sheet => Array.from(sheet.cssRules, rule => rule.cssText).join('\n')),
    ].join('\n')
    expect(menu.renderRoot.classList.contains('is-collapsed')).toBe(true)
    expect(css).toMatch(/\.ce-menu__item\.is-section\s*\{[^}]*display:\s*grid;[^}]*grid-template-rows:\s*1fr/s)
    expect(css).toMatch(/\.ce-menu__item\.is-section\s*\{[^}]*grid-template-rows:\s*0fr;[^}]*opacity:\s*0/s)
    expect(css).toMatch(/\.ce-menu__item\.is-section:not\(\[data-index="0"\]\)\s*\{[^}]*margin-bottom:\s*var\(--menu-item-gap,\s*0px\)/s)
    expect(css).toMatch(/\.ce-menu__list\s*\{[^}]*transition:[\s\S]*?min-width\s+var\(--menu-collapse-transition-duration/s)
    expect(css).toMatch(/\.ce-menu__row\s*\{[^}]*transition:[\s\S]*?grid-template-columns\s+var\(--menu-collapse-transition-duration/s)
    // jsdom 31 会把 minmax(0, 1fr) 序列化成 minmax(0px, 1fr)
    expect(css).toMatch(/grid-template-columns:\s*0px\s+minmax\(0(?:px)?,\s*1fr\)\s+0px\s+0px\s+0px\s+0px\s+0px/s)
    expect(section.querySelector('.ce-menu__label')!.textContent).toBe('系统')

    menu.collapsed = false
    await flush()
    expect(menu.renderRoot.classList.contains('is-collapsed')).toBe(false)
    expect(section.querySelector('.ce-menu__label')!.textContent).toBe('系统')
  })

  it('垂直菜单仍可用方向键展开子菜单', async () => {
    const menu = mount({
      items: [{ key: 'parent', text: '父项', children: [{ key: 'child', text: '子项' }] }]
    })
    await flush()

    item(menu, 'parent').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(menu.renderRoot.querySelector('ul.ce-menu__list--sub')).not.toBeNull()
    expect(item(menu, 'child')).not.toBeNull()
  })
})
