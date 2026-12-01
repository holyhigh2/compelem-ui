import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tree, CheckType } from '../src/components/datadisplay/tree/Tree'
import '../.generated/entries/ce-input-tag'
import '../.generated/entries/ce-input'
import '../.generated/entries/ce-overlay'
import '../.generated/entries/ce-tag'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-progress-circular'
import '../.generated/entries/ce-checkbox'
import '../.generated/entries/ce-scroller'
import { flush } from './helpers'

if (!customElements.get('ce-tree')) customElements.define('ce-tree', Tree)
// 先注册 Tree 依赖，再加载 Picker 模板，模拟生成入口的依赖加载顺序。
const { TreePicker } = await import('../src/components/form/tree-picker/TreePicker')
if (!customElements.get('ce-tree-picker')) customElements.define('ce-tree-picker', TreePicker)

const DATA = [
  { id: 1, label: '甲', children: [
    { id: 2, label: '同名' },
    { id: 3, label: '同名', disabled: true },
  ] },
  { id: 4, label: '丁' },
]

function mount(attrs = '') {
  const host = document.createElement('div')
  host.innerHTML = `<ce-tree-picker emit-native clearable ${attrs}></ce-tree-picker>`
  document.body.append(host)
  return host.firstElementChild as any
}

async function settle(frames = 5) {
  await flush(frames)
}

async function openTree(picker: any) {
  picker.open()
  await settle()
  // Overlay 把默认插槽移入 body 级 content，绝不能从 picker.shadowRoot 找树。
  const content = picker.overlay.contentEl.current as HTMLElement
  const tree = content.querySelector('ce-tree') as any
  expect(tree).toBeTruthy()
  expect(tree.data).toBe(picker.data)
  tree.expandToLevel(9999)
  for (let i = 0; i < 2; i++) {
    await flush()
    tree.resetVirtualList()
    await flush(1)
    tree.onListReady()
    await flush(1)
  }
  return tree
}

const inputOf = (picker: any) => {
  const inputTag = picker.shadowRoot.querySelector('ce-input-tag')
  return inputTag.shadowRoot.querySelector('ce-input').shadowRoot.querySelector('input') as HTMLInputElement
}

const tagsOf = (picker: any) => Array.from(
  picker.inputTag.shadowRoot.querySelectorAll('ce-tag')
) as any[]

/** 点击 Tag 内部真实关闭图标，覆盖 InputTag → Picker 的标签关闭链路。 */
function closeTag(picker: any, index: number) {
  const tag = tagsOf(picker)[index]
  const close = tag.shadowRoot.querySelector('.ce-tag-close') as HTMLElement
  close.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
}

const row = (tree: any, key: string | number) => tree.shadowRoot.querySelector(`.ce-tree-node[data-node-key="${key}"]`) as HTMLElement

describe('ce-tree-picker', () => {
  afterEach(async () => {
    ;(customElements.get('ce-overlay') as any)?.closeAll()
    Array.from(document.body.children).forEach(el => {
      if (!el.classList.contains('ce-overlay-container')) el.remove()
    })
    await flush(2)
    vi.restoreAllMocks()
  })

  it('多选按 key 解析标签，重复 label 关闭标签不会误删另一项', async () => {
    const picker = mount('multiple')
    picker.updateProps({ data: DATA, value: [2, 3] })
    await settle()
    expect(picker.getNode(2)?.data.label).toBe('同名')
    expect(picker.inputTag.displayValues).toEqual(['同名', '同名'])
    expect(tagsOf(picker)[0].textContent.trim()).toBe('同名')

    closeTag(picker, 0)
    await settle()
    expect(picker.value).toEqual([3])
  })

  it('单选 Tree select 写 model/update:value/change，父节点定位并关闭浮层', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA })
    await settle()
    const updates: any[] = []
    const changes: any[] = []
    picker.addEventListener('update:value', (e: any) => updates.push(e.detail))
    picker.addEventListener('change', (e: any) => changes.push(e.detail))
    const tree = await openTree(picker)
    tree.selectNode(3)
    expect(picker.value).toBeNull()
    tree.selectNode(2)
    await settle()
    expect(picker.value).toBe(2)
    expect(updates.map(item => item.value)).toEqual([2])
    expect(changes[0]).toMatchObject({ value: 2, label: '同名', labels: ['同名'] })
    expect(changes[0].node).toBe(DATA[0].children[0])
    expect(picker.opened).toBe(false)
  })

  it('多选以 getCheckedKeys(false) 为权威，Leaf 模式只提交叶子且保持打开', async () => {
    const picker = mount('multiple')
    picker.updateProps({ data: DATA, checkType: CheckType.Leaf })
    await settle()
    const tree = await openTree(picker)
    const changes: any[] = []
    picker.addEventListener('change', (e: any) => changes.push(e.detail))
    const box = row(tree, 2).querySelector('ce-checkbox') as any
    box.shadowRoot.querySelector('input').click()
    await settle()
    expect(tree.getCheckedKeys(false)).toEqual([2])
    expect(picker.value).toEqual([2])
    expect(picker.opened).toBe(true)
    expect(changes[0]).toMatchObject({ value: [2], labels: ['同名'] })

    // 外部受控值替换后，Tree 与标签同步，且程序同步不产生反向 change。
    picker.updateProps({ value: [4] })
    await settle()
    expect(tree.getCheckedKeys(false)).toEqual([4])
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['丁'])
    expect(changes).toHaveLength(1)
  })

  it('支持自定义 key/childrenKey，并按原始数字类型移除标签', async () => {
    const picker = mount('multiple')
    const data = [{ key: 10, text: '根', items: [{ key: 20, text: '叶' }] }]
    picker.updateProps({ data, nodeKey: 'key', labelKey: 'text', childrenKey: 'items', value: [20, '20'] })
    await settle()
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['叶', '叶'])
    closeTag(picker, 0)
    await settle()
    expect(picker.value).toEqual(['20'])
  })

  it('clear 使用多选/单选空值，并派发 clear 与 change', async () => {
    const multiple = mount('multiple')
    multiple.updateProps({ data: DATA, value: [2, 4] })
    await settle()
    const events: string[] = []
    multiple.addEventListener('change', () => events.push('change'))
    multiple.addEventListener('clear', () => events.push('clear'))
    multiple.clear()
    await settle()
    expect(multiple.value).toEqual([])
    expect(events).toEqual(['change', 'clear'])

    const single = mount()
    single.updateProps({ data: DATA, value: 2 })
    await settle()
    single.clear()
    expect(single.value).toBeNull()
    expect(single.emptyValue).toBeNull()
  })

  it('打开后刷新 Tree 虚拟列表、展开祖先并定位选中项', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA, value: 2 })
    await settle()
    const tree = picker.tree
    const reset = vi.spyOn(tree, 'resetVirtualList')
    const relocate = vi.spyOn(tree, 'relocate')
    const opened = await openTree(picker)
    expect(opened).toBe(tree)
    expect(tree.expandedIdMap['1']).toBe(true)
    expect(tree.activeNodeKey).toBe(2)
    expect(reset).toHaveBeenCalled()
    expect(relocate).toHaveBeenCalled()
    expect(document.querySelector('.ce-overlay-container')?.contains(tree)).toBe(true)
  })

  it('原生输入复用 Tree 搜索，空结果与 loading 有明确状态', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA })
    await settle()
    const tree = await openTree(picker)
    const input = inputOf(picker)
    input.value = '不存在'
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    await settle()
    expect(tree.search).toBe('不存在')
    expect(tree.renderList).toEqual([])
    const content = picker.overlay.contentEl.current as HTMLElement
    expect(content.querySelector('.ce-picker-state')?.textContent).toContain('暂无匹配项')

    picker.close()
    await settle()
    picker.updateProps({ loading: true })
    picker.open()
    await settle()
    expect(picker.overlay.contentEl.current.querySelector('.ce-picker-state')?.textContent).toContain('加载中')
  })

  it('键盘打开、ARIA combobox、Escape/Tab 关闭', async () => {
    const picker = mount('label="选择节点"')
    picker.updateProps({ data: DATA })
    await settle()
    const input = inputOf(picker)
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-haspopup')).toBe('tree')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true, cancelable: true }))
    await settle()
    expect(picker.opened).toBe(true)
    expect(input.getAttribute('aria-expanded')).toBe('true')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true, cancelable: true }))
    await settle()
    expect(picker.opened).toBe(false)
    picker.open()
    await settle()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, composed: true, cancelable: true }))
    await settle()
    expect(picker.opened).toBe(false)
  })

  it('空数据不渲染 Tree，禁用/只读/加载时不能打开', async () => {
    const empty = mount()
    empty.updateProps({ data: [] })
    await settle()
    empty.open()
    await settle()
    expect(empty.overlay.contentEl.current.querySelector('ce-tree')).toBeNull()
    expect(empty.overlay.contentEl.current.querySelector('.ce-picker-state')).toBeTruthy()

    for (const attrs of ['disabled', 'readonly', 'loading']) {
      const picker = mount(attrs)
      picker.updateProps({ data: DATA })
      await settle()
      picker.open()
      await settle(1)
      expect(picker.opened).toBe(false)
    }
  })
})
