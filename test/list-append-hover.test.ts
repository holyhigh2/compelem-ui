import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-list'
import '../.generated/entries/ce-list-item'
import '../.generated/entries/ce-list-header'

const flush = async (times = 4) => {
  for (let i = 0; i < times; i++) await new Promise(r => setTimeout(r, 20))
}

const mount = (html: string) => {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host
}

/** ce-list-item 的 append 容器（shadow 内） */
const appendSlot = (item: HTMLElement) => item.shadowRoot!.querySelector('.ce-list-append')!
const appendBase = (item: HTMLElement) => item.shadowRoot!.querySelector('.ce-list-append-base')!
const appendHover = (item: HTMLElement) => item.shadowRoot!.querySelector('.ce-list-append-hover')!

describe('ce-list-item append-hover（悬浮替换操作区）', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('写了 append-hover 才带 has-hover，未写时结构保持旧样', async () => {
    const host = mount(`<ce-list selectable>
      <ce-list-item heading="有操作区" value="a">
        <span slot="append">常态</span>
        <span slot="append-hover">×</span>
      </ce-list-item>
      <ce-list-item heading="只有常态" value="b"><span slot="append">常态</span></ce-list-item>
    </ce-list>`)
    await flush()
    const [withHover, plain] = [...host.querySelectorAll('ce-list-item')] as HTMLElement[]

    // 有 append-hover：容器带 has-hover（显隐规则只在这类条目上生效），两份内容都在
    expect(appendSlot(withHover).classList.contains('has-hover')).toBe(true)
    expect(appendHover(withHover).classList.contains('is-empty')).toBe(false)
    expect(appendBase(withHover).classList.contains('is-empty')).toBe(false)
    expect(appendHover(withHover).getAttribute('part')).toBe('append-hover')

    // 没写 append-hover：容器不带 has-hover，悬停副本空态隐藏，append 内容照旧渲染
    expect(appendSlot(plain).classList.contains('has-hover')).toBe(false)
    expect(appendHover(plain).classList.contains('is-empty')).toBe(true)
    expect(appendBase(plain).classList.contains('is-empty')).toBe(false)
  })

  it('动态增删 append-hover 内容，类名跟随变化（无需重建条目）', async () => {
    const host = mount(`<ce-list selectable>
      <ce-list-item heading="动态" value="a"><span slot="append">常态</span></ce-list-item>
    </ce-list>`)
    await flush()
    const item = host.querySelector('ce-list-item') as HTMLElement
    expect(appendSlot(item).classList.contains('has-hover')).toBe(false)

    const hover = document.createElement('span')
    hover.setAttribute('slot', 'append-hover')
    hover.textContent = '×'
    item.append(hover)
    await flush()
    expect(appendSlot(item).classList.contains('has-hover')).toBe(true)
    expect(appendHover(item).classList.contains('is-empty')).toBe(false)

    hover.remove()
    await flush()
    expect(appendSlot(item).classList.contains('has-hover')).toBe(false)
    expect(appendHover(item).classList.contains('is-empty')).toBe(true)
  })

  it('点操作区里的图标不选中该行，点内容区才选中', async () => {
    const host = mount(`<ce-list selectable>
      <ce-list-item heading="QQ" value="qq">
        <span slot="append">4 天前</span>
        <span slot="append-hover" id="pin">pin</span>
      </ce-list-item>
      <ce-list-item heading="微信" value="wechat">
        <span slot="append">6 天前</span>
      </ce-list-item>
    </ce-list>`)
    await flush()
    const [first, second] = [...host.querySelectorAll('ce-list-item')] as HTMLElement[]

    // 悬浮副本里的图标（light DOM 里的 slot 内容）
    first.querySelector('#pin')!.dispatchEvent(new Event('click', { bubbles: true, composed: true }))
    await flush()
    expect(first.hasAttribute('active')).toBe(false)

    // 对照：点内容区照常选中
    second.dispatchEvent(new Event('click', { bubbles: true, composed: true }))
    await flush()
    expect(second.hasAttribute('active')).toBe(true)

    // 点常态位（append）保持原行为，仍然选中该行
    first.querySelector('[slot="append"]')!.dispatchEvent(new Event('click', { bubbles: true, composed: true }))
    await flush()
    expect(first.hasAttribute('active')).toBe(true)
  })

  it('append 与 append-hover 不叠加渲染（同格叠放，隐藏方保留占位）', async () => {
    const host = mount(`<ce-list selectable>
      <ce-list-item heading="叠放" value="a">
        <span slot="append">常态</span>
        <span slot="append-hover">×</span>
      </ce-list-item>
    </ce-list>`)
    await flush()
    const item = host.querySelector('ce-list-item') as HTMLElement
    const slot = appendSlot(item)
    // 同一容器里只有 base + hover 两个子元素，且各自包住自己的 slot
    expect(slot.children.length).toBe(2)
    expect(slot.children[0].classList.contains('ce-list-append-base')).toBe(true)
    expect(slot.children[1].classList.contains('ce-list-append-hover')).toBe(true)
    expect(appendBase(item).querySelector('slot[name="append"]')).toBeTruthy()
    expect(appendHover(item).querySelector('slot[name="append-hover"]')).toBeTruthy()
  })
})

describe('ce-list-header append（标题右侧操作区）', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('有 append 内容时渲染操作区容器', async () => {
    const host = mount(`<ce-list>
      <ce-list-header inset>最近的搜索<span slot="append" id="gear">gear</span></ce-list-header>
      <ce-list-item heading="A" value="a"></ce-list-item>
    </ce-list>`)
    await flush()
    const header = host.querySelector('ce-list-header') as HTMLElement
    const append = header.shadowRoot!.querySelector('.ce-list-header-append')!
    expect(append.getAttribute('part')).toBe('append')
    expect(append.classList.contains('is-empty')).toBe(false)
    // 标题仍然在 title 容器里，inset 缩进只作用于它
    expect(header.shadowRoot!.querySelector('.ce-list-header-title')!.getAttribute('part')).toBe('title')
    expect(header.querySelector('#gear')!.getAttribute('slot')).toBe('append')
  })

  it('没有 append 内容时不占位（is-empty）', async () => {
    const host = mount(`<ce-list>
      <ce-list-header>分组</ce-list-header>
      <ce-list-item heading="A" value="a"></ce-list-item>
    </ce-list>`)
    await flush()
    const header = host.querySelector('ce-list-header') as HTMLElement
    expect(header.shadowRoot!.querySelector('.ce-list-header-append')!.classList.contains('is-empty')).toBe(true)
  })

  it('标题右侧操作区点击不会误选列表项', async () => {
    const host = mount(`<ce-list selectable>
      <ce-list-header>标题<span slot="append" id="gear">gear</span></ce-list-header>
      <ce-list-item heading="A" value="a"></ce-list-item>
    </ce-list>`)
    await flush()
    const item = host.querySelector('ce-list-item') as HTMLElement
    host.querySelector('#gear')!.dispatchEvent(new Event('click', { bubbles: true, composed: true }))
    await flush()
    expect(item.hasAttribute('active')).toBe(false)
  })
})
