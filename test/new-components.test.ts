import { describe, expect, it } from 'vitest'
import { Carousel } from '../src/components/datadisplay/carousel/Carousel'
import { Timeline } from '../src/components/datadisplay/timeline/Timeline'
import { TimelineItem } from '../src/components/datadisplay/timeline/TimelineItem'
import { Checkbox } from '../src/components/form/checkbox/Checkbox'
import { Mentions } from '../src/components/form/mentions/Mentions'
import { Transfer } from '../src/components/form/transfer/Transfer'
import { Overlay } from '../src/components/overlays/overlay/Overlay'

for (const [tag, ctor] of [
  ['ce-timeline', Timeline],
  ['ce-timeline-item', TimelineItem],
  ['ce-carousel', Carousel],
  ['ce-transfer', Transfer],
  ['ce-checkbox', Checkbox],
  ['ce-overlay', Overlay],
  ['ce-mentions', Mentions],
] as [string, any][]) {
  if (!customElements.get(tag)) customElements.define(tag, ctor)
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

const mount = <T extends HTMLElement>(el: T): T => {
  document.body.appendChild(el)
  return el
}

/** 在真实 textarea 上写入文本并把光标放到末尾，再触达 input 处理 */
const typeInto = (mentions: Mentions, text: string, caret = text.length) => {
  const input = mentions.renderRoot!.querySelector('textarea') as HTMLTextAreaElement
  input.value = text
  input.setSelectionRange(caret, caret)
  ;(mentions as any).onInput({ target: input })
  return input
}

describe('ce-timeline', () => {
  it('按节点顺序渲染标题与时间', async () => {
    const timeline = mount(new Timeline())
    timeline.append(
      Object.assign(new TimelineItem(), { title: '下单', time: '09:00' }),
      Object.assign(new TimelineItem(), { title: '发货', time: '10:00' })
    )
    await nextFrame()
    const items = timeline.querySelectorAll('ce-timeline-item')
    expect(items.length).toBe(2)
    expect(items[0].renderRoot!.querySelector('.ce-timeline-item__title')?.textContent).toBe('下单')
    expect(items[1].renderRoot!.querySelector('.ce-timeline-item__time')?.textContent).toBe('10:00')
    timeline.remove()
  })

  it('把排列方式下发到各节点：末节点不画连线', async () => {
    const timeline = mount(new Timeline())
    const first = new TimelineItem()
    const second = new TimelineItem()
    timeline.append(first, second)
    await nextFrame()

    expect(first.side).toBe('left')
    expect(first.last).toBe(false)
    expect(second.last).toBe(true)
    expect((second.renderRoot as HTMLElement).classList.contains('is-last')).toBe(true)

    timeline.mode = 'alternate'
    await nextFrame()
    expect(first.side).toBe('left')
    expect(second.side).toBe('right')
    expect(second.alternate).toBe(true)

    timeline.mode = 'right'
    await nextFrame()
    expect(first.side).toBe('right')
    expect((second.renderRoot as HTMLElement).classList.contains('is-alternate')).toBe(false)
    timeline.remove()
  })

  it('倒序时视觉末项是第一个 DOM 节点', async () => {
    const timeline = mount(new Timeline())
    const first = new TimelineItem()
    const second = new TimelineItem()
    timeline.append(first, second)
    await nextFrame()

    timeline.reverse = true
    await nextFrame()
    expect(first.last).toBe(true)
    expect(second.last).toBe(false)
    timeline.remove()
  })

  it('pending 与 hollow 渲染为空心圆点样式类', async () => {
    const item = mount(new TimelineItem())
    item.pending = true
    await nextFrame()
    const root = item.renderRoot as HTMLElement
    expect(root.classList.contains('is-pending')).toBe(true)

    item.pending = false
    item.hollow = true
    await nextFrame()
    expect(root.classList.contains('is-pending')).toBe(false)
    expect(root.classList.contains('is-hollow')).toBe(true)
    item.remove()
  })
})

describe('ce-carousel', () => {
  it('next/prev 切换下标并发出 change', async () => {
    const carousel = mount(new Carousel())
    carousel.items = [{ title: 'A' }, { title: 'B' }, { title: 'C' }]
    const changes: number[] = []
    carousel.setAttribute('emit-native', '')
    carousel.addEventListener('change', (e: any) => changes.push(e.detail.index))
    await nextFrame()
    expect(carousel.renderRoot!.querySelectorAll('.ce-carousel__slide').length).toBe(3)
    carousel.next()
    await nextFrame()
    expect(carousel.active).toBe(1)
    expect(changes).toEqual([1])
    carousel.prev()
    expect(carousel.active).toBe(0)
    carousel.remove()
  })

  it('默认 slide 位移，effect=fade 时切换为叠加淡入', async () => {
    const carousel = mount(new Carousel())
    carousel.items = [{ title: 'A' }, { title: 'B' }]
    await nextFrame()
    const root = carousel.renderRoot as HTMLElement
    const track = carousel.renderRoot!.querySelector('.ce-carousel__track') as HTMLElement
    expect(root.classList.contains('is-slide')).toBe(true)
    carousel.active = 1
    await nextFrame()
    expect(track.style.transform).toBe('translateX(-100%)')

    carousel.effect = 'fade'
    await nextFrame()
    expect(root.classList.contains('is-fade')).toBe(true)
    expect(track.style.transform).toBe('none')
    carousel.remove()
  })

  it('键盘左右键切换幻灯片', async () => {
    const carousel = mount(new Carousel())
    carousel.loop = false
    carousel.items = [{ title: 'A' }, { title: 'B' }, { title: 'C' }]
    await nextFrame()
    const root = carousel.renderRoot as HTMLElement
    const press = (key: string) => {
      const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      root.dispatchEvent(ev)
      return ev
    }
    const right = press('ArrowRight')
    expect(right.defaultPrevented).toBe(true)
    await nextFrame()
    expect(carousel.active).toBe(1)
    press('ArrowLeft')
    await nextFrame()
    expect(carousel.active).toBe(0)
    // 非循环到边界后继续按左键不变
    press('ArrowLeft')
    await nextFrame()
    expect(carousel.active).toBe(0)
    carousel.remove()
  })

  it('指示点通过 aria-controls 关联到对应幻灯片', async () => {
    const carousel = mount(new Carousel())
    carousel.items = [{ title: 'A' }, { title: 'B' }]
    await nextFrame()
    const dot = carousel.renderRoot!.querySelectorAll('.ce-carousel__dot')[1] as HTMLElement
    const slideId = dot.getAttribute('aria-controls')!
    expect(slideId).toBeTruthy()
    expect(carousel.renderRoot!.querySelector(`#${slideId}`)).not.toBeNull()
    carousel.remove()
  })
})

describe('ce-transfer', () => {
  it('勾选后移动会更新 value 并清空勾选态', async () => {
    const transfer = mount(new Transfer())
    transfer.data = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C' },
    ]
    transfer.value = ['c']
    await nextFrame()
    const lists = transfer.renderRoot!.querySelectorAll('.ce-transfer__list')
    expect(lists[0].children.length).toBe(2)
    expect(lists[1].children.length).toBe(1)
    ;(transfer as any).onCheck('left', { value: 'a', checked: true })
    expect((transfer as any).leftChecked).toEqual(['a'])
    transfer.moveRight()
    expect(transfer.value).toEqual(['c', 'a'])
    expect((transfer as any).leftChecked).toEqual([])
    transfer.remove()
  })

  it('双击单项完成穿梭', async () => {
    const transfer = mount(new Transfer())
    transfer.data = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ]
    await nextFrame()
    const left = transfer.renderRoot!.querySelector('.ce-transfer__list') as HTMLElement
    ;(left.children[0] as HTMLElement).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    expect(transfer.value).toEqual(['a'])
    await nextFrame()

    const right = transfer.renderRoot!.querySelectorAll('.ce-transfer__list')[1] as HTMLElement
    ;(right.children[0] as HTMLElement).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    expect(transfer.value).toEqual([])
    transfer.remove()
  })

  it('filterable 按关键字过滤两栏，并在无结果时显示空态', async () => {
    const transfer = mount(new Transfer())
    transfer.data = [
      { value: 'apple', label: '苹果' },
      { value: 'banana', label: '香蕉' },
    ]
    transfer.filterable = true
    await nextFrame()
    const lists = transfer.renderRoot!.querySelectorAll('.ce-transfer__list')
    expect(lists[0].children.length).toBe(2)
    expect(transfer.renderRoot!.querySelector('.ce-transfer__search input')).not.toBeNull()

    transfer.leftQuery = '苹'
    await nextFrame()
    expect(lists[0].children.length).toBe(1)

    transfer.leftQuery = 'zzz'
    await nextFrame()
    expect(lists[0].querySelector('.ce-transfer__empty')?.textContent).toBe('无匹配项')
    transfer.remove()
  })

  it('全选只作用于当前可见项，半选态可区分', async () => {
    const transfer = mount(new Transfer())
    transfer.data = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C', disabled: true },
    ]
    await nextFrame()
    ;(transfer as any).onAllCheck('left', { checked: true })
    // 禁用项不参与全选
    expect((transfer as any).leftChecked).toEqual(['a', 'b'])
    expect((transfer as any).selectAllState('left')).toBe('all')

    ;(transfer as any).onCheck('left', { value: 'a', checked: false })
    expect((transfer as any).selectAllState('left')).toBe('some')
    transfer.remove()
  })
})

describe('ce-mentions', () => {
  it('键入前缀后展示候选，选中回填文本', async () => {
    const mentions = mount(new Mentions())
    mentions.options = ['张三', '李四']
    await nextFrame()
    typeInto(mentions, '通知 @张')
    expect((mentions as any).open).toBe(true)
    expect((mentions as any).query).toBe('张')
    expect((mentions as any).filtered.length).toBe(1)
    ;(mentions as any).select({ value: 'zhangsan', label: '张三' })
    expect(mentions.value).toBe('通知 @张三 ')
    expect((mentions as any).open).toBe(false)
    mentions.remove()
  })

  it('候选面板与输入框同树，aria-activedescendant 可解析且选项不可聚焦', async () => {
    const mentions = mount(new Mentions())
    mentions.options = ['张三', '李四']
    await nextFrame()
    const input = typeInto(mentions, '通知 @张')
    await nextFrame()
    const root = mentions.renderRoot!
    const panel = root.querySelector('.ce-picker-panel')!
    expect(panel).not.toBeNull()
    expect(panel.getAttribute('role')).toBe('listbox')
    expect(input.getAttribute('aria-controls')).toBe(panel.id)
    // 同树才成立：activedescendant 指向的节点就在本 shadow 内
    const activeId = input.getAttribute('aria-activedescendant')!
    expect(activeId).toBeTruthy()
    expect(root.querySelector(`#${activeId}`)).not.toBeNull()
    const option = root.querySelector('[role="option"]')!
    expect(option.textContent).toContain('张三')
    expect(option.hasAttribute('tabindex')).toBe(false)
    mentions.remove()
  })

  it('行中的前缀也能触发，替换只影响光标前的提及片段', async () => {
    const mentions = mount(new Mentions())
    mentions.options = ['张三']
    await nextFrame()
    // 光标停在「你好@张」末尾，后面还有未输入完的内容
    const input = typeInto(mentions, '你好@张，请确认')
    input.setSelectionRange(4, 4)
    ;(mentions as any).onInput({ target: input })
    expect((mentions as any).open).toBe(true)
    ;(mentions as any).select({ value: 'zhangsan', label: '张三' })
    expect(mentions.value).toBe('你好@张三 ，请确认')
    mentions.remove()
  })

  it('多个前缀与自定义分隔符', async () => {
    const mentions = mount(new Mentions())
    mentions.options = ['张三', '项目甲']
    mentions.trigger = ['@', '#']
    mentions.split = ' '
    await nextFrame()
    typeInto(mentions, '指派给 #项')
    expect((mentions as any).open).toBe(true)
    expect((mentions as any).query).toBe('项')
    ;(mentions as any).select({ value: 'p1', label: '项目甲' })
    expect(mentions.value).toBe('指派给 #项目甲 ')

    mentions.split = ''
    typeInto(mentions, '抄送 @张')
    ;(mentions as any).select({ value: 'zhangsan', label: '张三' })
    expect(mentions.value).toBe('抄送 @张三')
    mentions.remove()
  })

  it('关键字变化时发出 search，供外部异步拉取候选', async () => {
    const mentions = mount(new Mentions())
    mentions.options = ['张三']
    mentions.setAttribute('emit-native', '')
    const queries: string[] = []
    mentions.addEventListener('search', (e: any) => queries.push(e.detail.query))
    await nextFrame()
    typeInto(mentions, '@张')
    typeInto(mentions, '@张三')
    expect(queries).toEqual(['张', '张三'])
    mentions.remove()
  })
})
