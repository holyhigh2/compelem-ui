import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-navbar'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-menu-item'
import '../.generated/entries/ce-icon'

const flush = async (times = 6) => {
  for (let i = 0; i < times; i++) await new Promise(resolve => setTimeout(resolve, 30))
}

function mount(props: Record<string, any> = {}) {
  const el = document.createElement('ce-navbar') as any
  el.setAttribute('emit-native', '')
  Object.assign(el, props)
  for (const [name, text] of Object.entries({ brand: '品牌', center: '中心', right: '操作' })) {
    const node = document.createElement('span')
    node.slot = name
    node.textContent = text
    el.append(node)
  }
  document.body.append(el)
  return el
}

const menuOf = (el: any) => el.shadowRoot.querySelector('ce-menu') as any
const item = (menu: any, key: string) => menu.renderRoot.querySelector(`li[data-key="${key}"]`) as HTMLElement

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-navbar 复用 ce-menu', () => {
  it('保留品牌/中部/右侧插槽，并使用水平导航菜单', async () => {
    const el = mount({
      items: [{ key: 'a', text: '甲' }, { key: 'b', text: '乙' }],
      activeKey: 'b',
      ariaLabel: '顶部导航',
      appearance: 'pill',
      borderMode: true
    })
    await flush()

    const menu = menuOf(el)
    expect(menu).not.toBeNull()
    expect(menu.vertical).toBe(false)
    expect(menu.navigation).toBe(true)
    expect(menu.activeKey).toBe('b')
    expect(menu.renderRoot.getAttribute('aria-label')).toBe('顶部导航')
    expect(item(menu, 'a').classList.contains('is-selected')).toBe(false)
    expect(item(menu, 'b').classList.contains('is-selected')).toBe(true)
    expect(item(menu, 'b').getAttribute('aria-current')).toBe('page')

    const assigned = (name: string) => {
      const slot = el.shadowRoot.querySelector(`slot[name="${name}"]`) as HTMLSlotElement
      return slot.assignedElements().map(node => node.textContent)
    }
    expect(assigned('brand')).toEqual(['品牌'])
    expect(assigned('center')).toEqual(['中心'])
    expect(assigned('right')).toEqual(['操作'])
  })

  it('点击内部文字按稳定 key 派发一次 select，由宿主控制激活项', async () => {
    const el = mount({
      items: [{ key: 'a', text: '甲' }, { key: 'b', text: '乙' }],
      activeKey: 'a'
    })
    await flush()
    const selects: any[] = []
    el.addEventListener('select', (event: CustomEvent) => selects.push(event.detail))

    item(menuOf(el), 'b').querySelector('.ce-menu__label')!.click()
    await flush()

    expect(selects).toHaveLength(1)
    expect(selects[0].key).toBe('b')
    expect(selects[0].item.text).toBe('乙')
    expect(item(menuOf(el), 'a').classList.contains('is-selected')).toBe(true)

    el.activeKey = 'b'
    await flush()
    expect(item(menuOf(el), 'a').getAttribute('aria-current')).toBe('false')
    expect(item(menuOf(el), 'b').getAttribute('aria-current')).toBe('page')
  })

  it('禁用项的内部内容点击不派发 select', async () => {
    const el = mount({
      items: [{ key: 'a', text: '甲' }, { key: 'b', text: '乙', disabled: true }],
      activeKey: 'a'
    })
    await flush()
    const selects: any[] = []
    el.addEventListener('select', (event: CustomEvent) => selects.push(event.detail))

    item(menuOf(el), 'b').querySelector('.ce-menu__label')!.click()
    await flush()

    expect(selects).toHaveLength(0)
    expect(item(menuOf(el), 'a').getAttribute('aria-current')).toBe('page')
  })

  it('水平菜单使用下方向键展开子菜单', async () => {
    const el = mount({
      items: [{ key: 'parent', text: '父项', children: [{ key: 'child', text: '子项' }] }]
    })
    await flush()

    item(menuOf(el), 'parent').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await flush()

    expect(menuOf(el).renderRoot.querySelector('ul.ce-menu__list--sub')).not.toBeNull()
    expect(item(menuOf(el), 'child')).not.toBeNull()

    item(menuOf(el), 'parent').click()
    await flush()
    expect(menuOf(el).renderRoot.querySelector('ul.ce-menu__list--sub')).toBeNull()

    item(menuOf(el), 'parent').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await flush()
    expect(item(menuOf(el), 'child')).not.toBeNull()
  })
})

describe('ce-navbar 插槽写法', () => {
  it('light DOM 的 ce-menu-item 树直接作为导航项，优先于 items', async () => {
    const el = document.createElement('ce-navbar') as any
    el.setAttribute('emit-native', '')
    el.setAttribute('active-key', 'product')
    el.items = [{ key: 'data', text: '数据项' }]
    el.innerHTML = `
      <span slot="brand">品牌</span>
      <ce-menu-item text="首页" key="home"></ce-menu-item>
      <ce-menu-item text="产品" key="product">
        <ce-menu>
          <ce-menu-item text="云主机" key="ecs"></ce-menu-item>
        </ce-menu>
      </ce-menu-item>
    `
    document.body.append(el)
    await flush()

    const menu = menuOf(el)
    expect(el.slotItems).toHaveLength(2)
    expect(menu.renderRoot.querySelector('li[data-key="data"]')).toBeNull()
    expect(item(menu, 'home')).not.toBeNull()
    expect(item(menu, 'product').classList.contains('is-selected')).toBe(true)

    menu._expandChildren(item(menu, 'product'))
    await flush()
    expect(item(menu, 'ecs')).not.toBeNull()
  })

  it('submenu-trigger 透传给内部菜单', async () => {
    const el = mount({
      items: [{ key: 'parent', text: '父项', children: [{ key: 'child', text: '子项' }] }],
      submenuTrigger: 'hover'
    })
    await flush()

    expect(menuOf(el).submenuTrigger).toBe('hover')
  })
})
