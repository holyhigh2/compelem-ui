import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../.generated/entries/ce-command-palette'
import '../.generated/entries/ce-command-palette-content'
import '../.generated/entries/ce-input'
import '../.generated/entries/ce-icon'

// jsdom 不实现 scrollIntoView，导航路径必然调用它
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

const flush = async (times = 6) => {
  for (let i = 0; i < times; i++) await new Promise(r => setTimeout(r, 30))
}

function mount(inner: string) {
  const host = document.createElement('div')
  host.innerHTML = `<ce-command-palette-content>${inner}</ce-command-palette-content>`
  document.body.append(host)
  return host.firstElementChild as any
}

const items = (el: any): HTMLElement[] => el.getItems()

describe('ce-command-palette-content 导航', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('容器补 listbox 语义，项补 option 与 id，activedescendant 跟随', async () => {
    const el = mount(`
      <div data-cp-item>新建文件</div>
      <div data-cp-item>打开设置</div>
    `)
    await flush()

    el.selectFirst()
    await flush()

    const main = el.renderRoot.querySelector('main')
    expect(main.getAttribute('role')).toBe('listbox')

    const list = items(el)
    expect(list).toHaveLength(2)
    expect(list[0].getAttribute('role')).toBe('option')
    expect(list[0].id).toBeTruthy()
    expect(list[0].getAttribute('aria-selected')).toBe('true')
    expect(list[1].getAttribute('aria-selected')).toBe('false')
    expect(main.getAttribute('aria-activedescendant')).toBe(list[0].id)
  })

  it('方向键循环移动，越过末项回到首项', async () => {
    const el = mount(`
      <div data-cp-item>一</div>
      <div data-cp-item>二</div>
      <div data-cp-item>三</div>
    `)
    await flush()

    el.move(1)
    expect(el.activeIndex).toBe(0)
    el.move(1)
    expect(el.activeIndex).toBe(1)
    el.move(1)
    el.move(1)
    expect(el.activeIndex).toBe(0)

    el.move(-1)
    expect(el.activeIndex).toBe(2)
  })

  it('未选中时向上落到末项', async () => {
    const el = mount(`
      <div data-cp-item>一</div>
      <div data-cp-item>二</div>
    `)
    await flush()
    el.move(-1)
    expect(el.activeIndex).toBe(1)
  })

  it('跳过 aria-disabled 项，全禁用时不动', async () => {
    const el = mount(`
      <div data-cp-item>一</div>
      <div data-cp-item aria-disabled="true">二</div>
      <div data-cp-item>三</div>
    `)
    await flush()

    el.move(1)
    expect(el.activeIndex).toBe(0)
    el.move(1)
    expect(el.activeIndex).toBe(2)

    const only = mount(`
      <div data-cp-item aria-disabled="true">甲</div>
      <div data-cp-item aria-disabled="true">乙</div>
    `)
    await flush()
    only.move(1)
    expect(only.activeIndex).toBe(-1)
  })

  it('隐藏项不参与导航（搜索过滤后不留死高亮）', async () => {
    const el = mount(`
      <div data-cp-item>一</div>
      <div data-cp-item hidden>二</div>
      <div data-cp-item style="display:none">三</div>
      <div data-cp-item>四</div>
    `)
    await flush()

    expect(items(el)).toHaveLength(2)
    el.move(1)
    el.move(1)
    expect(el.activeIndex).toBe(1)
    expect(items(el)[1].textContent!.trim()).toBe('四')
  })

  it('回车确认点击当前高亮项', async () => {
    const el = mount('<div data-cp-item id="cp-a">甲</div><div data-cp-item>乙</div>')
    await flush()

    let hit = ''
    items(el)[1].addEventListener('click', () => { hit = 'second' })
    items(el)[0].addEventListener('click', () => { hit = 'first' })

    el.handleKeydown(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }))
    await flush()
    // 无高亮时先选中首项再确认
    expect(hit).toBe('first')

    hit = ''
    el.handleKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }))
    el.handleKeydown(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }))
    await flush()
    expect(hit).toBe('second')
  })
})
