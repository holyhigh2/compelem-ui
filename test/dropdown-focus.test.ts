import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-dropdown'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-overlay'
import '../.generated/entries/ce-icon'
import { flush, nextFrame } from './helpers'

const ITEMS = ['授权', '删除']

function mount() {
  const host = document.createElement('div')
  host.innerHTML = `<ce-dropdown trigger="click" items='${JSON.stringify(ITEMS)}'><button slot="trigger">更多</button></ce-dropdown>`
  document.body.append(host)
  const dd = host.querySelector('ce-dropdown') as any
  return { dd, trigger: dd.querySelector('[slot=trigger]') as HTMLButtonElement }
}

/** 真实指针点击：pointerdown 先于 click */
function pointerClick(el: Element) {
  el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, button: 0, detail: 1 }))
}

/** 键盘激活触发器：无 pointerdown，click.detail === 0 */
function keyboardActivate(el: Element) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, detail: 0 }))
}

async function waitMenu(dd: any) {
  for (let i = 0; i < 40; i++) {
    await flush()
    const menu = dd.overlay?.renderRoot?.querySelector('ce-menu') as any
    if (menu?.shadowRoot?.querySelector('li.ce-menu__item')) return menu
    await nextFrame()
  }
  throw new Error('menu not rendered')
}

const firstItem = (menu: any) => menu.shadowRoot.querySelector('li.ce-menu__item') as HTMLLIElement

async function waitActive(item: HTMLLIElement) {
  for (let i = 0; i < 20; i++) {
    if (item.classList.contains('is-active')) return
    await new Promise(r => setTimeout(r, 20))
  }
}

describe('ce-dropdown 聚焦输入模态', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('指针点击打开时首项不出现 is-active，焦点留在触发器', async () => {
    const { dd, trigger } = mount()
    await flush()
    trigger.focus()
    pointerClick(trigger)
    const menu = await waitMenu(dd)

    expect(firstItem(menu).classList.contains('is-active')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('指针打开后首次按 ArrowDown 才聚焦首项', async () => {
    const { dd, trigger } = mount()
    await flush()
    trigger.focus()
    pointerClick(trigger)
    const menu = await waitMenu(dd)

    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }))
    await waitActive(firstItem(menu))

    expect(firstItem(menu).classList.contains('is-active')).toBe(true)
  })

  it('键盘激活打开时立即聚焦首项', async () => {
    const { dd, trigger } = mount()
    await flush()
    trigger.focus()
    keyboardActivate(trigger)
    const menu = await waitMenu(dd)
    await waitActive(firstItem(menu))

    expect(firstItem(menu).classList.contains('is-active')).toBe(true)
  })
})
