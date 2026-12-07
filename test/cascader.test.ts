import { afterEach, describe, expect, it, vi } from 'vitest'
import '../.generated/entries/ce-input-tag'
import '../.generated/entries/ce-input'
import '../.generated/entries/ce-overlay'
import '../.generated/entries/ce-tag'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-progress-circular'
import '../.generated/entries/ce-checkbox'
import '../.generated/entries/ce-scroller'
import { flush } from './helpers'

const { Cascader } = await import('../src/components/form/cascader/Cascader')
if (!customElements.get('ce-cascader')) customElements.define('ce-cascader', Cascader)

const DATA = [
  { value: 10, label: '甲', children: [
    { value: 20, label: '乙', children: [
      { value: 30, label: '丙' },
      { value: '31', label: '同名' },
      { value: 40, label: '禁用', disabled: true },
    ] },
  ] },
  { value: 50, label: '丁' },
]

function mount(attrs = '') {
  const host = document.createElement('div')
  host.innerHTML = `<ce-cascader emit-native clearable ${attrs}></ce-cascader>`
  document.body.append(host)
  return host.firstElementChild as any
}

async function settle(frames = 5) {
  await flush(frames)
}

const click = (el: Element) =>
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

// 面板已内联回宿主 shadow（ARIA 同树），直接按类名查。
const panel = (picker: any) => picker.shadowRoot.querySelector('.ce-cascader-panel') as HTMLElement
const colCount = (picker: any) => panel(picker).querySelectorAll('.ce-cascader-column').length
const columnsOf = (picker: any) => Array.from(panel(picker).querySelectorAll('.ce-cascader-column'))
/** 按可见文本定位某一列内的选项节点（新 Cascader 不再暴露 ce-tree 的 node-key）。 */
function findOption(picker: any, level: number, label: string) {
  const column = columnsOf(picker)[level]
  if (!column) return undefined
  return Array.from(column.querySelectorAll('.ce-cascader-option')).find(
    (li: any) => li.querySelector('.ce-cascader-label')?.textContent === label
  ) as HTMLElement | undefined
}
async function openPanel(picker: any) {
  picker.open()
  await settle()
  expect(panel(picker).querySelector('.ce-cascader')).toBeTruthy()
}
/** 点击某列选项：父级展开，叶子单选提交 / 多选切换勾选。 */
async function clickOption(picker: any, level: number, label: string) {
  const li = findOption(picker, level, label)
  expect(li, `option ${label}@${level}`).toBeTruthy()
  click(li!)
  await settle()
}
/** 勾选父级复选框触发级联：选项 li 上 checkbox 已 stop，需直接点内部 input。 */
async function clickCheckbox(picker: any, level: number, label: string) {
  const box = findOption(picker, level, label)?.querySelector('.ce-cascader-check') as any
  expect(box, `checkbox ${label}@${level}`).toBeTruthy()
  customElements.upgrade(box)
  await settle(1)
  const input = box.shadowRoot.querySelector('input') as HTMLInputElement
  expect(input).toBeTruthy()
  click(input)
  await settle()
}
async function clickConfirm(picker: any) {
  const btn = panel(picker).querySelector('.ce-cascader-confirm') as HTMLElement
  expect(btn).toBeTruthy()
  click(btn)
  await settle()
}

const tagsOf = (picker: any) => Array.from(picker.inputTag.shadowRoot.querySelectorAll('ce-tag')) as any[]
const inputOf = (picker: any) => picker.inputTag.shadowRoot.querySelector('ce-input').shadowRoot.querySelector('input') as HTMLInputElement

function closeTag(picker: any, index: number) {
  const close = tagsOf(picker)[index].shadowRoot.querySelector('.ce-tag-close') as HTMLElement
  click(close)
}

describe('ce-cascader', () => {
  afterEach(async () => {
    ;(customElements.get('ce-overlay') as any)?.closeAll()
    Array.from(document.body.children).forEach(el => {
      if (!el.classList.contains('ce-overlay-container')) el.remove()
    })
    await flush(2)
    vi.restoreAllMocks()
  })

  it('单选按完整 path 解析标签、面板逐列高亮与 getPath', async () => {
    const picker = mount()
    const value = [10, 20, '31']
    picker.updateProps({ data: DATA, value })
    await settle()
    expect(picker.tags).toEqual([{ token: 'ce-key:[10,20,"31"]', label: '甲 / 乙 / 同名' }])
    expect(tagsOf(picker)[0].textContent.trim()).toBe('甲 / 乙 / 同名')
    expect(picker.getPath('31')?.map((node: any) => node.value)).toEqual([10, 20, '31'])
    expect(picker.getPath(value)).toEqual([DATA[0], DATA[0].children[0], DATA[0].children[0].children[1]])
    expect(picker.getPath([20, 999])).toBeNull()

    await openPanel(picker)
    // 受控 path 逐级展开为三列，每列当前节点标记 is-active / aria-selected。
    expect(colCount(picker)).toBe(3)
    expect(findOption(picker, 0, '甲')!.classList.contains('is-active')).toBe(true)
    expect(findOption(picker, 2, '同名')!.getAttribute('aria-selected')).toBe('true')
    expect(findOption(picker, 2, '丙')!.classList.contains('is-active')).toBe(false)
  })

  it('点击父节点只展开，点击叶子提交完整数字路径并关闭', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA })
    await settle()
    await openPanel(picker)
    const changes: any[] = []
    picker.addEventListener('change', (e: any) => changes.push(e.detail))

    expect(colCount(picker)).toBe(1)
    await clickOption(picker, 0, '甲')
    expect(colCount(picker)).toBe(2)
    expect(picker.value).toBeNull()
    expect(changes).toEqual([])

    await clickOption(picker, 1, '乙')
    expect(colCount(picker)).toBe(3)
    await clickOption(picker, 2, '丙')
    expect(picker.value).toEqual([10, 20, 30])
    expect(changes[0]).toEqual({
      value: [10, 20, 30],
      labels: ['甲 / 乙 / 丙'],
      nodes: [DATA[0].children[0].children[0]],
      paths: [[10, 20, 30]],
    })
    expect(picker.opened).toBe(false)
  })

  it('多选点父级级联勾选可用叶子，确定提交完整路径', async () => {
    const picker = mount('multiple')
    picker.updateProps({ data: DATA })
    await settle()
    await openPanel(picker)

    await clickOption(picker, 0, '甲')
    // 勾选父级 乙 → 级联其下全部可用叶子（禁用叶子 40 被排除）。
    await clickCheckbox(picker, 1, '乙')
    expect(picker.checkedPaths).toEqual([[10, 20, 30], [10, 20, '31']])
    expect(findOption(picker, 1, '乙')!.classList.contains('is-checked')).toBe(true)
    // 未点确定前不写 model，浮层保持打开。
    expect(picker.value).toBeNull()
    expect(picker.opened).toBe(true)

    await clickConfirm(picker)
    expect(picker.value).toEqual([[10, 20, 30], [10, 20, '31']])
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['甲 / 乙 / 丙', '甲 / 乙 / 同名'])
    expect(picker.opened).toBe(false)

    // 外部受控值替换后标签与勾选同步，程序同步不产生提交。
    picker.updateProps({ value: [[50]] })
    await settle()
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['丁'])
    await openPanel(picker)
    expect(findOption(picker, 0, '丁')!.classList.contains('is-checked')).toBe(true)

    // 仅勾选部分叶子时父级显示半选。
    picker.updateProps({ value: [[10, 20, 30]] })
    await settle()
    await openPanel(picker)
    await clickOption(picker, 0, '甲')
    expect(findOption(picker, 1, '乙')!.classList.contains('is-indeterminate')).toBe(true)
  })

  it('单选 check-type=independent 时父级也能提交，面板保持展开', async () => {
    const picker = mount('check-type="independent"')
    picker.updateProps({ data: DATA })
    await settle()
    await openPanel(picker)
    const changes: any[] = []
    picker.addEventListener('change', (e: any) => changes.push(e.detail))

    await clickOption(picker, 0, '甲')
    expect(picker.value).toEqual([10])
    expect(picker.opened).toBe(true)
    expect(colCount(picker)).toBe(2)
    expect(changes[0]).toMatchObject({ value: [10], labels: ['甲'] })
    // 提交父级后光标随新列收敛，activedescendant 不悬空
    expect(picker.__comboboxAria['aria-activedescendant']).toBeTruthy()

    await clickOption(picker, 1, '乙')
    expect(picker.value).toEqual([10, 20])
    expect(picker.opened).toBe(true)
    expect(colCount(picker)).toBe(3)

    // 点叶子仍提交并关闭
    await clickOption(picker, 2, '丙')
    expect(picker.value).toEqual([10, 20, 30])
    expect(picker.opened).toBe(false)
  })

  it('多选 check-type=independent 勾父级不级联子树', async () => {
    const picker = mount('multiple check-type="independent"')
    picker.updateProps({ data: DATA })
    await settle()
    await openPanel(picker)

    await clickOption(picker, 0, '甲')
    await clickOption(picker, 1, '乙')
    await clickCheckbox(picker, 1, '乙')
    expect(picker.checkedPaths).toEqual([[10, 20]])
    expect(findOption(picker, 1, '乙')!.classList.contains('is-checked')).toBe(true)
    expect(findOption(picker, 1, '乙')!.classList.contains('is-indeterminate')).toBe(false)
    expect(findOption(picker, 2, '丙')!.classList.contains('is-checked')).toBe(false)

    await clickConfirm(picker)
    expect(picker.value).toEqual([[10, 20]])
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['甲 / 乙'])

    // 外部父路径保持原样，不回展开成其下叶子
    picker.updateProps({ value: [[10]] })
    await settle()
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['甲'])
    await openPanel(picker)
    expect(picker.checkedPaths).toEqual([[10]])
  })

  it('多选 check-type=leaf 时父级不参与勾选', async () => {
    const picker = mount('multiple check-type="leaf"')
    picker.updateProps({ data: DATA })
    await settle()
    await openPanel(picker)

    await clickOption(picker, 0, '甲')
    await clickCheckbox(picker, 1, '乙')
    expect(picker.checkedPaths).toEqual([])

    await clickOption(picker, 1, '乙')
    await clickCheckbox(picker, 2, '丙')
    expect(picker.checkedPaths).toEqual([[10, 20, 30]])
  })

  it('按 path 关闭标签，不误删其他分支或同标签项', async () => {
    const picker = mount('multiple')
    picker.updateProps({ data: DATA, value: [[10, 20, 30], [10, 20, '31'], [50]] })
    await settle()
    closeTag(picker, 1)
    await settle()
    expect(picker.value).toEqual([[10, 20, 30], [50]])
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['甲 / 乙 / 丙', '丁'])
  })

  it('禁用节点不能选中或勾选，无效 path 不产生标签', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA, value: [10, 20, 999] })
    await settle()
    expect(picker.value).toEqual([10, 20, 999])
    expect(picker.tags).toEqual([{ token: 'ce-key:[10,20,999]', label: '' }])

    await openPanel(picker)
    const disabled = findOption(picker, 2, '禁用')!
    expect(disabled.classList.contains('is-disabled')).toBe(true)
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    await clickOption(picker, 2, '禁用')
    expect(picker.value).toEqual([10, 20, 999])

    const multiple = mount('multiple')
    multiple.updateProps({ data: DATA })
    await settle()
    await openPanel(multiple)
    await clickOption(multiple, 0, '甲')
    await clickOption(multiple, 1, '乙')
    const disabledLeaf = findOption(multiple, 2, '禁用')!
    const box = disabledLeaf.querySelector('.ce-cascader-check') as any
    customElements.upgrade(box)
    await settle(1)
    expect(box.disabled).toBe(true)
    await clickOption(multiple, 2, '禁用')
    expect(multiple.value).toBeNull()
  })

  it('clear 使用单/多选空值并重置面板，不遗留导航与勾选', async () => {
    const single = mount()
    single.updateProps({ data: DATA, value: [10, 20, 30] })
    await settle()
    await openPanel(single)
    single.clear()
    await settle()
    expect(single.value).toBeNull()
    expect(single.emptyValue).toBeNull()
    expect(single.activePath).toEqual([])
    expect(single.checkedPaths).toEqual([])

    const multiple = mount('multiple')
    multiple.updateProps({ data: DATA, value: [[10, 20, 30]] })
    await settle()
    await openPanel(multiple)
    multiple.clear()
    await settle()
    expect(multiple.value).toEqual([])
    expect(multiple.emptyValue).toEqual([])
    expect(multiple.checkedPaths).toEqual([])
  })

  it('搜索以扁平路径展示命中项并高亮，命中叶子可点选提交', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA, value: [10, 20, 30] })
    await settle()
    await openPanel(picker)
    const input = inputOf(picker)
    input.value = '丙'
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    await settle()
    expect(picker.searchText).toBe('丙')

    const hits = Array.from(panel(picker).querySelectorAll('.ce-cascader-search-item'))
    expect(hits).toHaveLength(1)
    const labels = Array.from(hits[0].querySelectorAll('.ce-cascader-search-label'))
    expect(labels.map((node: any) => node.textContent)).toEqual(['甲', '乙', '丙'])
    expect(labels[2].classList.contains('is-match')).toBe(true)
    expect(labels[0].classList.contains('is-match')).toBe(false)

    click(hits[0])
    await settle()
    expect(picker.value).toEqual([10, 20, 30])
    expect(picker.opened).toBe(false)
  })

  it('浮层打开后禁用/只读/加载状态拦截选择、勾选、标签关闭与清除', async () => {
    for (const state of ['disabled', 'readonly', 'loading']) {
      const picker = mount('multiple')
      picker.updateProps({ data: DATA, value: [[10, 20, 30]] })
      await settle()
      await openPanel(picker)
      picker.updateProps({ [state]: true })
      await settle()

      // loading 会把面板替换为状态占位，其余状态下叶子列仍在；逐一尝试交互，缺节点则跳过。
      const same = findOption(picker, 2, '同名')
      if (same) click(same)
      const confirm = panel(picker).querySelector('.ce-cascader-confirm')
      if (confirm) click(confirm)
      closeTag(picker, 0)
      picker.clear()
      await settle()
      expect(picker.value).toEqual([[10, 20, 30]])
    }
  })

  it('每列按 maxRows 收敛高度，键盘移动把光标滚进可视区', async () => {
    const picker = mount('max-rows="3"')
    picker.updateProps({ data: DATA })
    await settle()
    await openPanel(picker)

    // 行数上限交给 CSS（列高 = 行高 × maxRows），宿主只写行数；<=0 写 none 表示不限。
    expect(picker.maxRows).toBe(3)
    expect(picker.popupStyle).toContain('--ce-cascader-max-rows:3')
    const unlimited = mount('max-rows="0"')
    unlimited.updateProps({ data: DATA })
    await settle()
    unlimited.open()
    await settle()
    expect(unlimited.popupStyle).toContain('--ce-cascader-max-rows:none')

    // 列高被收敛后，方向键必须把光标带进可视区（这里把列压成 2 行高做几何模拟）。
    const column = columnsOf(picker)[0]
    const first = findOption(picker, 0, '甲')!
    const second = findOption(picker, 0, '丁')!
    const rect = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, left: 0, right: 100, width: 100, x: 0, y: top, toJSON: () => ({}) }) as DOMRect
    vi.spyOn(column, 'getBoundingClientRect').mockReturnValue(rect(100, 160))
    vi.spyOn(first, 'getBoundingClientRect').mockReturnValue(rect(100, 130))
    vi.spyOn(second, 'getBoundingClientRect').mockReturnValue(rect(170, 200))

    expect(picker.cursorKey).toEqual(10)
    picker.onTriggerKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }))
    await settle()
    expect(picker.cursorKey).toEqual(50)
    // 选项底边 200 超出列底 160（含 2px 留白），列向上滚 42px
    expect((column as HTMLElement).scrollTop).toBe(42)
  })

  it('面板内联在宿主 shadow 内并用 fixed 定位，ARIA 指针可解析到真实 option', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA, value: [10, 20, 30] })
    await settle()
    await openPanel(picker)

    const el = panel(picker)
    // shadow 内联：宿主 shadowRoot 直接包含面板（不再被 Overlay 搬到 body）
    expect(picker.shadowRoot.contains(el)).toBe(true)
    expect(el.style.position).toBe('fixed')
    expect(el.style.left).toMatch(/px$/)
    expect(el.style.maxWidth).toContain('100vw')

    const comboEl = inputOf(picker)
    expect(comboEl.getAttribute('aria-haspopup')).toBe('listbox')
    expect(comboEl.getAttribute('aria-controls')).toBe(picker.panelId)

    // 展开即把光标落在已选节点上：activedescendant 必须能在同一 shadow 树里查到
    const active = comboEl.getAttribute('aria-activedescendant')
    expect(active).toBeTruthy()
    expect(active).toBe(picker.activeOptionId)
    expect(panel(picker).querySelector(`#${active}`)).toBeTruthy()

    // 方向键继续移动光标，指针跟着更新
    picker.onTriggerKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }))
    await settle()
    const moved = inputOf(picker).getAttribute('aria-activedescendant')
    expect(moved).toBeTruthy()
    expect(moved).toBe(picker.activeOptionId)
    expect(panel(picker).querySelector(`#${moved}`)).toBeTruthy()
  })

  it('面板打开时方向键移动光标、外部点击与 Escape 均可关闭', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA })
    await settle()
    await openPanel(picker)

    const before = picker.cursorKey
    picker.onTriggerKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }))
    await settle()
    expect(picker.cursorKey).not.toBe(before)
    expect(picker.activeOptionId).toBeTruthy()

    picker.onTriggerKeydown(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    await settle()
    expect(picker.opened).toBe(false)

    await openPanel(picker)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    await settle()
    expect(picker.opened).toBe(false)
  })
})
