import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-menu-item'
import '../.generated/entries/ce-icon'

const flush = async (times = 8) => {
  for (let i = 0; i < times; i++) await new Promise(resolve => setTimeout(resolve, 25))
}

/** 用插槽写法的标记建一个菜单 */
function mountSlot(markup: string, props: Record<string, any> = {}) {
  const el = document.createElement('ce-menu') as any
  el.setAttribute('emit-native', '')
  el.setAttribute('inline', '')
  el.setAttribute('round', '')
  el.innerHTML = markup
  Object.assign(el, props)
  document.body.append(el)
  return el
}

const item = (menu: any, key: string) => menu.renderRoot.querySelector(`li[data-key="${key}"]`) as HTMLElement

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-menu 插槽写法', () => {
  it('ce-menu-item 与 items 数据等价：文字、key、select 一致', async () => {
    const menu = mountSlot(`
      <ce-menu-item text="甲" key="a"></ce-menu-item>
      <ce-menu-item text="乙" key="b"></ce-menu-item>
      <ce-menu-item text="丙" key="c" disabled></ce-menu-item>
    `)
    await flush()

    expect(menu.slotItems).toHaveLength(3)
    expect(menu.renderRoot.querySelectorAll('ul.ce-menu__list--root > li.ce-menu__item')).not.toHaveLength(0)
    expect(item(menu, 'a').querySelector('.ce-menu__label')!.textContent).toBe('甲')
    expect(item(menu, 'c').classList.contains('is-disabled')).toBe(true)

    const selects: any[] = []
    menu.addEventListener('select', (event: CustomEvent) => selects.push(event.detail))
    item(menu, 'b').click()
    await flush()
    expect(selects.map(s => s.key)).toEqual(['b'])
  })

  it('子菜单写成嵌套 ce-menu，逐层展开', async () => {
    const menu = mountSlot(`
      <ce-menu-item text="产品" key="product">
        <ce-menu>
          <ce-menu-item text="数据库" key="db">
            <ce-menu>
              <ce-menu-item text="Redis" key="redis"></ce-menu-item>
            </ce-menu>
          </ce-menu-item>
        </ce-menu>
      </ce-menu-item>
    `)
    await flush()

    expect(menu.slotItems[0].children[0].text).toBe('数据库')
    expect(menu.slotItems[0].children[0].children[0].key).toBe('redis')

    menu._expandChildren(item(menu, 'product'))
    await flush()
    expect(item(menu, 'db')).not.toBeNull()

    menu._expandChildren(item(menu, 'db'))
    await flush()
    expect(item(menu, 'redis')).not.toBeNull()
  })

  it('有 ce-menu-item 时 items 数据不参与；属性改动会重新解析', async () => {
    const menu = mountSlot('<ce-menu-item text="甲" key="a"></ce-menu-item>', {
      items: [{ key: 'x', text: '数据项' }]
    })
    await flush()

    expect(menu.renderRoot.querySelector('li[data-key="x"]')).toBeNull()
    expect(item(menu, 'a')).not.toBeNull()

    // 改属性（Vue / 框架重渲染改的就是这个）
    menu.querySelector('ce-menu-item')!.setAttribute('text', '甲（改）')
    await flush()
    expect(menu.renderRoot.querySelector('li[data-key="a"] .ce-menu__label')!.textContent).toBe('甲（改）')

    // 追加条目
    const extra = document.createElement('ce-menu-item')
    extra.setAttribute('text', '乙')
    extra.setAttribute('key', 'b')
    menu.append(extra)
    await flush()
    expect(item(menu, 'b')).not.toBeNull()
    expect(menu.slotItems).toHaveLength(2)
  })

  it('没有 ce-menu-item 时继续用 items 数据', async () => {
    const el = document.createElement('ce-menu') as any
    el.setAttribute('emit-native', '')
    el.setAttribute('inline', '')
    el.items = [{ key: 'only', text: '仅数据' }]
    document.body.append(el)
    await flush()

    expect(el.slotItems).toBeNull()
    expect(item(el, 'only')).not.toBeNull()
  })

  it('分组标题与快捷键按属性解析', async () => {
    const menu = mountSlot(`
      <ce-menu-item section text="命令"></ce-menu-item>
      <ce-menu-item text="保存" key="save" hot-key="ctrl+s"></ce-menu-item>
    `)
    await flush()

    expect(menu.slotItems[0]).toEqual({ section: '命令' })
    expect(menu.slotItems[1].hotKey).toEqual(['ctrl', 's'])
    expect(menu.renderRoot.querySelector('li.is-section').textContent!.trim()).toBe('命令')
  })
})
