import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-dropdown'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-overlay'
import '../.generated/entries/ce-icon'
import { flush, nextFrame } from './helpers'

/**
 * 回归点：搜索框的 input 事件。
 *
 * Overlay 会把面板搬到 body 下的单例容器，面板因此离开了 Dropdown 的 shadow 树；
 * 模板上的 `@input` 走 shadowRoot 委托，搬走后 composedPath 里没有它，
 * 事件就静默失效（表现为「输入了但列表不过滤」）。
 *
 * 现在由 Overlay 在搬移后调用 `setPortalRoot` 把委托锚点跟过去，本用例同时锁住了
 * 「锚点确实生效」和「仍然走委托、没有退化成元素监听」两件事。
 */

const ITEMS = ['新建文件', '打开文件', '保存', '另存为', '导出为 PDF', '打印', '关闭']

function mount() {
  const host = document.createElement('div')
  // items 是必填 prop，用属性传入避免升级时的 required 告警
  host.innerHTML = `<ce-dropdown searchable trigger="click" items='${JSON.stringify(ITEMS)}'><button slot="trigger">文件</button></ce-dropdown>`
  document.body.append(host)
  return host.querySelector('ce-dropdown') as any
}

const click = (el: Element) => {
  el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, button: 0 }))
}

/** 面板由 opened 懒渲染：等输入框出现在 Overlay 的 renderRoot 里 */
async function open(dd: any) {
  click(dd.querySelector('[slot=trigger]'))
  let input: HTMLInputElement | null = null
  for (let i = 0; i < 40; i++) {
    await nextFrame()
    input = dd.overlay?.renderRoot?.querySelector('.ce-dropdown__search-input') as HTMLInputElement | null
    if (input) break
    await new Promise(r => setTimeout(r, 10))
  }
  await flush()
  return input as HTMLInputElement
}

const type = async (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

const shownTexts = (dd: any): string[] => {
  const menu = dd.overlay.renderRoot.querySelector('ce-menu')
  return [...menu.shadowRoot.querySelectorAll('li.ce-menu__item')].map(li => li.textContent.trim())
}

describe('ce-dropdown 搜索过滤', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('输入关键字后 query 与列表同步收敛（搬迁后委托仍生效）', async () => {
    const dd = mount()
    await flush()

    const input = await open(dd)
    expect(input).toBeTruthy()
    expect(dd.overlay.renderRoot.contains(input)).toBe(true)
    // 面板已离开 shadow 树，这是本用例成立的前提
    expect(dd.shadowRoot.contains(input)).toBe(false)
    expect(shownTexts(dd).length).toBe(7)

    await type(input, '文件')
    expect(dd.query).toBe('文件')
    expect(dd.visibleItems).toEqual(['新建文件', '打开文件'])
    expect(shownTexts(dd)).toEqual(['新建文件', '打开文件'])

    // 清空即还原
    await type(input, '')
    expect(dd.visibleItems.length).toBe(7)

    // 大小写/空格不敏感
    await type(input, ' PDF ')
    expect(dd.visibleItems).toEqual(['导出为 PDF'])
  })

  it('无匹配时渲染空态占位且不可选中', async () => {
    const dd = mount()
    await flush()

    const input = await open(dd)
    await type(input, 'zzz')
    expect(dd.visibleItems).toEqual([])
    expect(shownTexts(dd)).toEqual(['无匹配项'])
    expect(dd.menuItems[0].disabled).toBe(true)
  })

  it('再次打开会清空关键字与输入框，委托锚点不重复挂', async () => {
    const dd = mount()
    await flush()

    const first = await open(dd)
    await type(first, '保存')
    expect(dd.visibleItems).toEqual(['保存'])

    dd.overlay.close()
    await flush()
    click(dd.querySelector('[slot=trigger]'))
    await flush()

    const again = dd.overlay.renderRoot.querySelector('.ce-dropdown__search-input') as HTMLInputElement
    // 面板只渲染一次，元素被复用
    expect(again).toBe(first)
    expect(dd.query).toBe('')
    expect(again.value).toBe('')
    expect(shownTexts(dd).length).toBe(7)

    await type(again, '印')
    expect(dd.visibleItems).toEqual(['打印'])
  })

  it('输入过滤后自动高亮首项，焦点留在搜索框，并同步 aria-activedescendant', async () => {
    const dd = mount()
    await flush()
    const input = await open(dd)
    input.focus()
    const aria = input.getAttribute('aria-activedescendant')
    expect(aria).toBeFalsy()
    expect(input.getAttribute('role')).toBe('combobox')

    await type(input, '导出')
    expect(dd.visibleItems).toEqual(['导出为 PDF'])
    const menu = dd.overlay.renderRoot.querySelector('ce-menu')
    const rows = [...menu.shadowRoot.querySelectorAll('li.ce-menu__item')] as HTMLElement[]
    expect(rows[0].classList.contains('is-active')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[0].id)
    expect(input.getAttribute('aria-controls')).toBe(menu.id)
    expect(rows[0].id).toBeTruthy()
    expect(menu.shadowRoot.activeElement).toBeNull()

    // 清空查询：不预高亮
    await type(input, '')
    expect(menu.shadowRoot.querySelector('li.ce-menu__item.is-active')).toBeNull()
    expect(input.getAttribute('aria-activedescendant')).toBeFalsy()
  })

  it('↑/↓ 在可用项之间循环移动高亮，禁用项与分割线不参与', async () => {
    const host = document.createElement('div')
    const items = ['一', { text: '禁用', disabled: true }, null, '二', '三']
    host.innerHTML = `<ce-dropdown searchable trigger="click" items='${JSON.stringify(items)}'><button slot="trigger">菜单</button></ce-dropdown>`
    document.body.append(host)
    const dd = host.querySelector('ce-dropdown') as any
    await flush()
    const input = await openCustom(dd)
    input.focus()
    const menu = dd.overlay.renderRoot.querySelector('ce-menu')
    const texts = () => [...menu.shadowRoot.querySelectorAll('li.ce-menu__item.is-active')].map(el => (el as HTMLElement).textContent.trim())

    // 空查询不预高亮；ArrowDown 从首项开始，跳过禁用项和分割线
    expect(texts()).toEqual([])
    key(input, 'ArrowDown')
    expect(texts()).toEqual(['一'])
    key(input, 'ArrowDown')
    expect(texts()).toEqual(['二'])
    key(input, 'ArrowDown')
    expect(texts()).toEqual(['三'])
    key(input, 'ArrowDown')
    expect(texts()).toEqual(['一'])
    key(input, 'ArrowUp')
    expect(texts()).toEqual(['三'])
    expect(menu.shadowRoot.activeElement).toBeNull()
    expect(input.getAttribute('aria-activedescendant')).toBe(menu.shadowRoot.querySelector('li.ce-menu__item.is-active')!.id)
  })

  it('Enter 触发当前高亮项并收起面板；hover 与键盘高亮同步', async () => {
    const dd = mount()
    await flush()
    const input = await open(dd)
    const menu = dd.overlay.renderRoot.querySelector('ce-menu')
    let picked: any = null
    dd.on('select', (e: any) => { picked = e })
    const rows = () => [...menu.shadowRoot.querySelectorAll('li.ce-menu__item')] as HTMLElement[]

    await type(input, '文件')
    expect(rows()[0].textContent.trim()).toBe('新建文件')
    // hover 第二项后高亮同步，且只剩一行高亮
    rows()[1].dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    expect(rows().filter(el => el.classList.contains('is-active')).map(el => el.textContent.trim())).toEqual(['打开文件'])
    expect(input.getAttribute('aria-activedescendant')).toBe(rows()[1].id)

    key(input, 'Enter')
    await flush()
    expect(picked).toMatchObject({ item: '打开文件', index: 1 })
    expect(dd.overlay.__visible).toBe(false)

    // 重新打开后状态复位
    const again = await open(dd)
    expect(again.getAttribute('aria-activedescendant')).toBeFalsy()
    expect(menu.shadowRoot.querySelector('li.ce-menu__item.is-active')).toBeNull()
  })

  it('无匹配项时 Enter 不派发选择', async () => {
    const dd = mount()
    await flush()
    const input = await open(dd)
    let picked = false
    dd.on('select', () => { picked = true })
    await type(input, 'zzz')
    expect(dd.visibleItems).toEqual([])
    expect(input.getAttribute('aria-activedescendant')).toBeFalsy()
    key(input, 'Enter')
    await flush()
    expect(picked).toBe(false)
    expect(dd.overlay.__visible).toBe(true)
  })
})

async function openCustom(dd: any) {
  click(dd.querySelector('[slot=trigger]'))
  let input: HTMLInputElement | null = null
  for (let i = 0; i < 40; i++) {
    await nextFrame()
    input = dd.overlay?.renderRoot?.querySelector('.ce-dropdown__search-input') as HTMLInputElement | null
    if (input) break
    await new Promise(r => setTimeout(r, 10))
  }
  await flush()
  return input as HTMLInputElement
}

function key(input: Element, k: string) {
  input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, cancelable: true }))
}

