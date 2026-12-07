import { describe, expect, it, vi } from 'vitest'
import { PickerPanel, type PickerOption } from '../src/components/picker/picker-panel/PickerPanel'

const opts = (...labels: string[]): PickerOption[] =>
  labels.map(label => ({ value: label, label }))

const key = (k: string) => new KeyboardEvent('keydown', { key: k, cancelable: true })

describe('PickerPanel 索引与键盘', () => {
  it('setItems 收敛越界索引，并跳过禁用项', () => {
    const panel = new PickerPanel({ idPrefix: 'p' })
    panel.setItems(opts('a', 'b', 'c'))
    panel.activeIndex = 2
    panel.setItems(opts('a', 'b'))
    expect(panel.activeIndex).toBe(1)

    panel.setItems([{ value: 'x', label: 'x', disabled: true }, { value: 'y', label: 'y' }])
    expect(panel.activeIndex).toBe(1)
    expect(panel.active?.value).toBe('y')
  })

  it('move 循环移动且跳过禁用项，全是禁用项时不动', () => {
    const panel = new PickerPanel({ idPrefix: 'p' })
    panel.setItems([
      { value: 'a', label: 'a' },
      { value: 'b', label: 'b', disabled: true },
      { value: 'c', label: 'c' },
    ])
    expect(panel.move(1)).toBe(true)
    expect(panel.activeIndex).toBe(2)
    expect(panel.move(1)).toBe(true)
    expect(panel.activeIndex).toBe(0)
    expect(panel.move(-1)).toBe(true)
    expect(panel.activeIndex).toBe(2)

    panel.setItems([{ value: 'a', label: 'a', disabled: true }])
    expect(panel.move(1)).toBe(false)
  })

  it('first / last / page 落到可用项', () => {
    const panel = new PickerPanel({
      idPrefix: 'p',
      virtual: { rowHeight: 32, viewportHeight: 96 },
    })
    panel.setItems(opts('a', 'b', 'c', 'd', 'e'))
    expect(panel.first()).toBe(true)
    expect(panel.activeIndex).toBe(0)
    expect(panel.last()).toBe(true)
    expect(panel.activeIndex).toBe(4)
    // 视口 96 / 行高 32 = 3 行，PageUp 回退 3
    panel.page(-1)
    expect(panel.activeIndex).toBe(1)
  })

  it('handleKey 消费方向键与 Enter，Tab 只触发关闭', () => {
    const panel = new PickerPanel({ idPrefix: 'p' })
    panel.setItems(opts('a', 'b'))
    const onSelect = vi.fn()
    const onClose = vi.fn()

    expect(panel.handleKey(key('ArrowDown'), { onSelect, onClose })).toBe(true)
    expect(panel.activeIndex).toBe(1)
    expect(panel.handleKey(key('Enter'), { onSelect, onClose })).toBe(true)
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'b' }), 1)

    expect(panel.handleKey(key('Escape'), { onSelect, onClose })).toBe(true)
    expect(onClose).toHaveBeenCalledWith('escape')

    onClose.mockClear()
    expect(panel.handleKey(key('Tab'), { onSelect, onClose })).toBe(false)
    expect(onClose).toHaveBeenCalledWith('tab')
  })

  it('虚拟化窗口按 scrollTop 计算，非虚拟化返回全量', () => {
    const plain = new PickerPanel({ idPrefix: 'p' })
    plain.setItems(opts('a', 'b', 'c'))
    expect(plain.range).toEqual([0, 3])

    const virt = new PickerPanel({ idPrefix: 'p', virtual: { rowHeight: 32, viewportHeight: 64, overscan: 1 } })
    virt.setItems(opts(...Array.from({ length: 20 }, (_, i) => `i${i}`)))
    expect(virt.range).toEqual([0, 3])
    virt.onScroll(32 * 10)
    // 起点 10 - overscan 1，终点 ceil((320+64)/32)=12 + 1
    expect(virt.range).toEqual([9, 13])
  })

  it('syncScroll 把内核的 scrollTop 写回容器', () => {
    const virt = new PickerPanel({ idPrefix: 'p', virtual: { rowHeight: 32, viewportHeight: 64 } })
    virt.setItems(opts(...Array.from({ length: 10 }, (_, i) => `i${i}`)))
    virt.activeIndex = 9
    virt.last()
    const el = { scrollTop: 0 } as HTMLElement
    virt.syncScroll(el)
    expect(el.scrollTop).toBeGreaterThan(0)
  })
})

describe('PickerPanel 行模型（分组）', () => {
  const grouped = () =>
    [
      { type: 'group' as const, label: '水果', key: 'g1' },
      { type: 'option' as const, option: { value: 'apple', label: '苹果' }, key: 'o1' },
      { type: 'option' as const, option: { value: 'pear', label: '梨' }, key: 'o2' },
      { type: 'group' as const, label: '蔬菜', key: 'g2' },
      { type: 'option' as const, option: { value: 'leek', label: '韭菜' }, key: 'o3' },
    ]

  it('组头不进入可选项序列，索引只数 option 行', () => {
    const panel = new PickerPanel({ idPrefix: 'p' })
    panel.setRows(grouped())
    expect(panel.count).toBe(3)
    expect(panel.items.map(i => i.value)).toEqual(['apple', 'pear', 'leek'])
    expect(panel.rows.length).toBe(5)

    panel.first()
    expect(panel.activeRow).toBe(1)
    panel.move(1)
    expect(panel.active?.value).toBe('pear')
    expect(panel.activeRow).toBe(2)
    panel.move(1)
    // 跨过第二个组头
    expect(panel.active?.value).toBe('leek')
    expect(panel.activeRow).toBe(4)
  })

  it('setItems 等价的单 section 与 setRows 行为一致', () => {
    const flat = new PickerPanel({ idPrefix: 'p' })
    flat.setItems(opts('a', 'b'))
    const sectioned = new PickerPanel({ idPrefix: 'p' })
    sectioned.setRows([
      { type: 'option', option: { value: 'a', label: 'a' }, key: 'a' },
      { type: 'option', option: { value: 'b', label: 'b' }, key: 'b' },
    ])
    expect(sectioned.count).toBe(flat.count)
    expect(sectioned.activeId).toBe(flat.activeId)
  })

  it('总高按行高累加，组头可用独立行高', () => {
    const panel = new PickerPanel({
      idPrefix: 'p',
      virtual: { rowHeight: 32, groupRowHeight: 24, viewportHeight: 96 },
    })
    panel.setRows(grouped())
    // 3 个 option × 32 + 2 个组头 × 24
    expect(panel.contentHeight).toBe(3 * 32 + 2 * 24)
  })

  it('虚拟化窗口含组头时 padTop 与切片一致', () => {
    const panel = new PickerPanel({
      idPrefix: 'p',
      virtual: { rowHeight: 32, groupRowHeight: 24, viewportHeight: 64, overscan: 1 },
    })
    panel.setRows(grouped())
    // 第二组组头在 24+64=88，视口 64 落在第一组内
    expect(panel.range).toEqual([0, 4])
    expect(panel.padTop).toBe(0)

    panel.activeIndex = 2
    panel.last()
    // 末行 top=112，视口 64 → scrollTop=80；窗口从第 1 行开始（overscan=1），其 top=24
    expect(panel.scrollTop).toBe(80)
    expect(panel.range).toEqual([1, 5])
    expect(panel.padTop).toBe(24)
    expect(panel.window.map(r => r.type)).toEqual(['option', 'option', 'group', 'option'])
  })

  it('组头行没有 activeId，渲染用 groupId', () => {
    const panel = new PickerPanel({ idPrefix: 'ux' })
    expect(panel.groupId('g1')).toBe('ux-group-g1')
    panel.setRows(grouped())
    panel.first()
    expect(panel.activeId).toBe('ux-opt-0')
  })
})
