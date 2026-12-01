import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tree } from '../src/components/datadisplay/tree/Tree'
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

async function openTree(picker: any) {
  picker.open()
  await settle()
  const tree = picker.overlay.contentEl.current.querySelector('ce-tree') as any
  expect(tree).toBeTruthy()
  expect(tree.data).toBe(picker.data)
  for (let i = 0; i < 2; i++) {
    await flush()
    tree.resetVirtualList()
    await flush(1)
    tree.onListReady()
    await flush(1)
  }
  return tree
}

const row = (tree: any, key: string | number) => tree.shadowRoot.querySelector(`.ce-tree-node[data-node-key="${key}"]`) as HTMLElement
const checkbox = (tree: any, key: string | number) => row(tree, key).querySelector('ce-checkbox') as any
const tagsOf = (picker: any) => Array.from(picker.inputTag.shadowRoot.querySelectorAll('ce-tag')) as any[]
const inputOf = (picker: any) => picker.inputTag.shadowRoot.querySelector('ce-input').shadowRoot.querySelector('input') as HTMLInputElement

function closeTag(picker: any, index: number) {
  const close = tagsOf(picker)[index].shadowRoot.querySelector('.ce-tag-close') as HTMLElement
  close.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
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

  it('单选按完整 path 解析标签、Tree 选中项与 getPath', async () => {
    const picker = mount()
    const value = [10, 20, '31']
    picker.updateProps({ data: DATA, value })
    await settle()
    expect(picker.tags).toEqual([{ token: 'ce-key:[10,20,"31"]', label: '甲 / 乙 / 同名' }])
    expect(tagsOf(picker)[0].textContent.trim()).toBe('甲 / 乙 / 同名')
    expect(picker.getPath('31')?.map((node: any) => node.value)).toEqual([10, 20, '31'])
    expect(picker.getPath(value)).toEqual([DATA[0], DATA[0].children[0], DATA[0].children[0].children[1]])
    expect(picker.getPath([20, 999])).toBeNull()
    const tree = await openTree(picker)
    expect(tree.activeNodeKey).toBe('31')
    expect(row(tree, '31').getAttribute('aria-selected')).toBe('true')
  })

  it('点击父节点只展开，点击叶子提交完整数字路径并关闭', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA })
    await settle()
    const tree = await openTree(picker)
    tree.collapseToLevel(-1)
    await settle()
    expect(tree.hasAttribute('expand-on-click')).toBe(true)
    expect(tree.expandOnClick).toBe(true)
    const changes: any[] = []
    const expansions: any[] = []
    picker.addEventListener('change', (e: any) => changes.push(e.detail))
    picker.addEventListener('expand', (e: any) => expansions.push(e.detail))

    row(tree, 10).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await settle()
    expect(tree.expandedIdMap['10']).toBe(true)
    expect(expansions[0]).toMatchObject({ expanded: true, data: DATA[0] })
    expect(picker.value).toBeNull()
    expect(changes).toEqual([])

    row(tree, 20).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await settle()
    row(tree, 30).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await settle()
    expect(picker.value).toEqual([10, 20, 30])
    expect(changes[0]).toEqual({
      value: [10, 20, 30],
      labels: ['甲 / 乙 / 丙'],
      nodes: [DATA[0].children[0].children[0]],
      paths: [[10, 20, 30]],
    })
    expect(picker.opened).toBe(false)
  })

  it('多选只提交叶子 paths，保留数字与字符串 key 类型', async () => {
    const picker = mount('multiple')
    picker.updateProps({ data: DATA })
    await settle()
    const tree = await openTree(picker)
    checkbox(tree, 30).shadowRoot.querySelector('input').click()
    await settle()
    checkbox(tree, '31').shadowRoot.querySelector('input').click()
    await settle()
    expect(picker.value).toEqual([[10, 20, 30], [10, 20, '31']])
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['甲 / 乙 / 丙', '甲 / 乙 / 同名'])
    expect(picker.opened).toBe(true)

    picker.updateProps({ value: [[50]] })
    await settle()
    expect(tree.getCheckedKeys(false)).toEqual([50])
    expect(picker.tags.map((tag: any) => tag.label)).toEqual(['丁'])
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
    const tree = await openTree(picker)
    row(tree, 40).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await settle()
    expect(picker.value).toEqual([10, 20, 999])

    const multiple = mount('multiple')
    multiple.updateProps({ data: DATA })
    await settle()
    const multiTree = await openTree(multiple)
    multiple.tree.toggleCheckNode(40, true)
    await settle()
    expect(multiple.value).toBeNull()
    expect(checkbox(multiTree, 40).disabled).toBe(true)
  })

  it('clear 使用单/多选空值并同步 Tree，不遗留勾选', async () => {
    const single = mount()
    single.updateProps({ data: DATA, value: [10, 20, 30] })
    await settle()
    const tree = await openTree(single)
    single.clear()
    await settle()
    expect(single.value).toBeNull()
    expect(single.emptyValue).toBeNull()
    expect(tree.activeNodeKey).toBeNull()

    const multiple = mount('multiple')
    multiple.updateProps({ data: DATA, value: [[10, 20, 30]] })
    await settle()
    const multiTree = await openTree(multiple)
    multiple.clear()
    await settle()
    expect(multiple.value).toEqual([])
    expect(multiple.emptyValue).toEqual([])
    expect(multiTree.getCheckedKeys(false)).toEqual([])
  })

  it('搜索复用 Tree，打开时展开受控 path 的祖先', async () => {
    const picker = mount()
    picker.updateProps({ data: DATA, value: [10, 20, 30] })
    await settle()
    const tree = await openTree(picker)
    expect(tree.expandedIdMap['10']).toBe(true)
    expect(tree.expandedIdMap['20']).toBe(true)
    const input = inputOf(picker)
    input.value = '丁'
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    await settle()
    expect(tree.search).toBe('丁')
    expect(tree.renderList.map((node: any) => node.value)).toEqual([50])
  })

  it('浮层打开后禁用/只读/加载状态拦截 Tree、标签和清除操作', async () => {
    for (const state of ['disabled', 'readonly', 'loading']) {
      const picker = mount('multiple')
      picker.updateProps({ data: DATA, value: [[10, 20, 30]] })
      await settle()
      const tree = await openTree(picker)
      const box = checkbox(tree, 31)
      customElements.upgrade(box)
      await settle(1)
      const checkInput = box.shadowRoot.querySelector('input') as HTMLInputElement
      expect(checkInput).toBeTruthy()
      picker.updateProps({ [state]: true })
      await settle()
      tree.selectNode(50)
      checkInput.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      closeTag(picker, 0)
      picker.clear()
      await settle()
      expect(picker.value).toEqual([[10, 20, 30]])
    }
  })
})
