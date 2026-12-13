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
    expect(css).toMatch(/\.ce-menu__item\.is-section:not\(\[data-index="0"\]\)\s*\{[^}]*margin-bottom:\s*var\(--menu-item-gap,\s*0(?:px)?\)/s)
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

describe('ce-menu 横向导航的子菜单', () => {
  /** jsdom 没有布局：给每一行/子层人造矩形，才能验证定位公式 */
  const stubRects = (menu: any) => {
    const host = menu.getBoundingClientRect()
    Object.defineProperty(host, 'x', { value: 100, configurable: true })
    ;(menu as any).getBoundingClientRect = () => ({ x: 100, y: 200, left: 100, top: 200, width: 600, height: 40, right: 700, bottom: 240 })
    const rows = Array.from(menu.renderRoot.querySelectorAll('li.ce-menu__item > .ce-menu__row')) as HTMLElement[]
    rows.forEach((row, i) => {
      const rect = { x: 220 + i * 90, y: 208, left: 220 + i * 90, top: 208, width: 80, height: 24, right: 300 + i * 90, bottom: 232 }
      row.getBoundingClientRect = () => rect as DOMRect
    })
    const subs = Array.from(menu.renderRoot.querySelectorAll('ul.ce-menu__list--sub')) as HTMLElement[]
    subs.forEach((sub) => {
      const rect = { x: 0, y: 0, left: 0, top: 0, width: 140, height: 100, right: 140, bottom: 100 }
      sub.getBoundingClientRect = () => rect as DOMRect
    })
  }

  it('一级子菜单落在栏目正下方，三级改贴父项右侧', async () => {
    const menu = mount({
      inline: true,
      vertical: false,
      items: [
        { key: 'home', text: '首页' },
        {
          key: 'product', text: '产品',
          children: [
            { key: 'ecs', text: '云主机' },
            { key: 'db', text: '数据库', children: [{ key: 'redis', text: 'Redis' }] }
          ]
        }
      ]
    })
    await flush()
    stubRects(menu)

    // 一级：横向导航的下拉——落在栏目行下方（行 bottom=232，宿主 top=200）
    item(menu, 'product').dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    menu._expandChildren(item(menu, 'product'))
    await flush()
    const lv1 = menu.renderRoot.querySelector('ul.ce-menu__list--sub[data-path="1"]') as HTMLElement
    expect(lv1).not.toBeNull()
    expect(parseFloat(lv1.style.top)).toBeGreaterThanOrEqual(20)

    // 三级：必须贴父项右侧展开，不能再往下堆（jsdom 无布局，只断言方向关系；
    // 真实像素由浏览器实测覆盖）
    stubRects(menu)
    menu._expandChildren(item(menu, 'db'))
    await flush()
    const lv2 = menu.renderRoot.querySelector('ul.ce-menu__list--sub[data-path="1-1"]') as HTMLElement
    expect(lv2).not.toBeNull()
    expect(parseFloat(lv2.style.left)).toBeGreaterThan(parseFloat(lv1.style.left))
    expect(parseFloat(lv2.style.top)).toBeLessThan(parseFloat(lv1.style.top))
  })

  it('指针离开整个菜单时收起所有子层', async () => {
    const menu = mount({
      inline: true,
      vertical: false,
      items: [{ key: 'product', text: '产品', children: [{ key: 'ecs', text: '云主机', children: [{ key: 'x', text: 'X' }] }] }]
    })
    await flush()
    stubRects(menu)

    menu._expandChildren(item(menu, 'product'))
    await flush()
    stubRects(menu)
    menu._expandChildren(item(menu, 'ecs'))
    await flush()
    expect(menu.renderRoot.querySelectorAll('ul.ce-menu__list--sub').length).toBe(2)

    const closes: any[] = []
    menu.addEventListener('submenu-close', (event: CustomEvent) => closes.push(event.detail.path))
    menu.renderRoot.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()

    expect(menu.renderRoot.querySelectorAll('ul.ce-menu__list--sub').length).toBe(0)
    expect(closes.sort()).toEqual(['0', '0-0'])
  })

  it('选中叶子项后收起子菜单，勾选项不收起', async () => {
    const menu = mount({
      inline: true,
      vertical: false,
      items: [
        {
          key: 'product', text: '产品',
          children: [{ key: 'ecs', text: '云主机' }]
        }
      ]
    })
    await flush()
    stubRects(menu)
    menu._expandChildren(item(menu, 'product'))
    await flush()
    expect(menu.renderRoot.querySelectorAll('ul.ce-menu__list--sub').length).toBe(1)

    item(menu, 'ecs').click()
    await flush()
    expect(menu.renderRoot.querySelectorAll('ul.ce-menu__list--sub').length).toBe(0)

    // 勾选项：点完仍展开，方便继续多选
    const checks = mount({
      inline: true,
      vertical: false,
      items: [{ key: 'm', text: '更多', children: [{ key: 'c1', text: '甲', checkMode: 'checkbox' }] }]
    })
    await flush()
    stubRects(checks)
    checks._expandChildren(item(checks, 'm'))
    await flush()
    item(checks, 'c1').click()
    await flush()
    expect(checks.renderRoot.querySelectorAll('ul.ce-menu__list--sub').length).toBe(1)
  })
})

