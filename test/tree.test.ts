import { afterEach, describe, expect, it } from 'vitest'
import { CheckType, Tree } from '../src/components/datadisplay/tree/Tree'
import '../.generated/entries/ce-checkbox'
import '../.generated/entries/ce-scroller'

// Tree 尚无生成入口；测试直接注册源类，不修改 .generated。
if (!customElements.get('ce-tree')) customElements.define('ce-tree', Tree)
import { flush } from './helpers'

const DATA = [
  { id: 1, label: '一', children: [
    { id: 2, label: '二', children: [{ id: 3, label: '三' }, { id: 4, label: '四', disabledCheckbox: true }] },
    { id: 5, label: '五', disabled: true },
  ] },
  { id: 6, label: '六' },
]

function mount() {
  const host = document.createElement('div')
  host.innerHTML = '<ce-tree emit-native></ce-tree>'
  document.body.append(host)
  return host.firstElementChild as any
}

async function settle(tree: any) {
  tree.expandToLevel(9999)
  for (let i = 0; i < 2; i++) {
    await flush()
    tree.resetVirtualList()
    await flush(1)
    tree.onListReady()
    await flush(1)
  }
}

const row = (tree: any, key: string | number) => tree.shadowRoot.querySelector(`.ce-tree-node[data-node-key="${key}"]`) as HTMLElement
const checkbox = (tree: any, key: string | number) => row(tree, key).querySelector('ce-checkbox') as any

describe('ce-tree 受控选择与勾选协调', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('selectedKey/checkedKeys 支持数字键且程序同步不反向 emit', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA, selectedKey: 3, checkedKeys: [2, 3] })
    await settle(tree)
    const selected: any[] = []
    const checked: any[] = []
    tree.addEventListener('select', (e: any) => selected.push(e.detail))
    tree.addEventListener('check', (e: any) => checked.push(e.detail))
    expect(tree.activeNodeKey).toBe(3)
    expect(row(tree, 3).getAttribute('aria-selected')).toBe('true')
    expect(tree.getCheckedKeys(false)).toEqual([1, 2, 3])
    tree.updateProps({ selectedKey: 6, checkedKeys: [6] })
    await settle(tree)
    expect(tree.activeNodeKey).toBe(6)
    expect(tree.getCheckedKeys(false)).toEqual([6])
    expect(selected).toEqual([])
    expect(checked).toEqual([])
    tree.clearSelection()
    expect(tree.activeNodeKey).toBeNull()
  })

  it('连接前写入 props 时挂载后仍按最终 data 重建索引', async () => {
    const host = document.createElement('div')
    host.innerHTML = '<ce-tree emit-native></ce-tree>'
    const tree = host.firstElementChild as any
    tree.updateProps({ data: DATA, selectedKey: 3 })
    document.body.append(host)
    await settle(tree)
    expect(tree.getNode(3)?.data).toBe(DATA[0].children[0].children[0])
    expect(tree.activeNodeKey).toBe(3)
    expect(row(tree, 3).getAttribute('aria-selected')).toBe('true')
  })

  it('selectNode 统一数字/字符串键、允许重复重选，disabled/不存在安全返回', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA })
    await settle(tree)
    const selected: any[] = []
    tree.addEventListener('select', (e: any) => selected.push(e.detail.data.id))
    tree.selectNode(3)
    tree.selectNode('3')
    tree.selectNode(999)
    tree.selectNode(5)
    expect(selected).toEqual([3, 3])
    expect(tree.activeNodeKey).toBe(3)
  })

  it('Cascade 勾选更新子孙和祖先半选，并跳过 disabled/disabledCheckbox', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA, showCheck: true, checkType: CheckType.Cascade, checkedKeys: [] })
    await settle(tree)
    tree.toggleCheckNode(1, true)
    expect(tree.getCheckedKeys(false)).toEqual([1, 2, 3])
    expect(tree.getCheckedKeys(true)).toEqual([1, 2, 3])
    tree.toggleCheckNode(3, false)
    expect(tree.getCheckedKeys(false)).toEqual([])
    expect(tree.getCheckedKeys(true)).toEqual([])
    expect(checkbox(tree, 1).isChecked()).toBe(false)
    expect(checkbox(tree, 4).disabled).toBe(true)
    expect(checkbox(tree, 5).disabled).toBe(true)
    tree.toggleCheckNode(4, true)
    tree.toggleCheckNode(5, true)
    expect(tree.getCheckedKeys(false)).toEqual([])
  })

  it('UI 取消一个叶子只影响自身：同分支兄弟保持勾选、祖先转半选', async () => {
    const tree = mount()
    const data = [{
      id: 'p', label: '数据统计', children: [
        { id: 'a', label: '访问统计' },
        { id: 'b', label: '销售报表' },
      ]
    }]
    tree.updateProps({ data, showCheck: true, checkType: CheckType.Cascade, checkedKeys: [] })
    await settle(tree)
    tree.toggleCheckNode('p', true)
    expect(tree.getCheckedKeys(false)).toEqual(['p', 'a', 'b'])

    // UI 路径（onCheck）：取消一个叶子不能把整包里已勾选的键一起取消
    checkbox(tree, 'b').shadowRoot.querySelector('input').click()
    await settle(tree)
    expect(checkbox(tree, 'b').isChecked()).toBe(false)
    expect(checkbox(tree, 'a').isChecked()).toBe(true)
    expect(tree.getCheckedKeys(false)).toEqual(['a'])
    expect(tree.getCheckedKeys(true)).toEqual(['p', 'a'])
    expect(checkbox(tree, 'p').__indeterminate).toBe(true)

    // 取消后再勾回：祖先重新变全选
    checkbox(tree, 'b').shadowRoot.querySelector('input').click()
    await settle(tree)
    expect(tree.getCheckedKeys(false)).toEqual(['p', 'a', 'b'])
    expect(checkbox(tree, 'p').isChecked()).toBe(true)
    expect(checkbox(tree, 'p').__indeterminate).toBe(false)
  })

  it('Leaf 只允许叶子，Independent 只更新自身', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA, showCheck: true, checkType: CheckType.Leaf, checkedKeys: [] })
    await settle(tree)
    tree.toggleCheckNode(1, true)
    expect(tree.getCheckedKeys(false)).toEqual([])
    expect(checkbox(tree, 1).disabled).toBe(true)
    tree.toggleCheckNode(3, true)
    expect(tree.getCheckedKeys(false)).toEqual([3])
    tree.updateProps({ checkType: CheckType.Independent, checkedKeys: [] })
    await settle(tree)
    tree.toggleCheckNode(1, true)
    expect(tree.getCheckedKeys(false)).toEqual([1])
    tree.toggleCheckAll(true)
    expect(tree.getCheckedKeys(false)).toEqual([1, 2, 3, 6])
  })

  it('UI 勾选与程序 API 共用结果且只有 UI 发 check', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA, showCheck: true, checkType: CheckType.Independent, checkedKeys: [] })
    await settle(tree)
    const events: any[] = []
    tree.addEventListener('check', (e: any) => events.push(e.detail))
    checkbox(tree, 3).shadowRoot.querySelector('input').click()
    await settle(tree)
    expect(tree.getCheckedKeys(false)).toEqual([3])
    expect(events).toHaveLength(1)
    tree.setCheckedKeys([2, 6])
    tree.toggleCheckNodes([3, 6], true)
    await settle(tree)
    expect(tree.getCheckedKeys(false)).toEqual([2, 3, 6])
    expect(events).toHaveLength(1)
  })

  it('data watch 清空重建 disabled，行复用不会残留禁用态', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA, showCheck: true, checkedKeys: [] })
    await settle(tree)
    expect(checkbox(tree, 5).disabled).toBe(true)
    const next = JSON.parse(JSON.stringify(DATA))
    next[0].children[1].disabled = false
    tree.updateProps({ data: next })
    await settle(tree)
    expect(checkbox(tree, 5).disabled).toBe(false)
    expect(row(tree, 5).classList.contains('ce-tree-disabled')).toBe(false)
  })

  it('自定义 childrenKey/labelKey 用于扁平化、搜索和显示', async () => {
    const tree = mount()
    tree.updateProps({ data: [{ key: 'a', text: '父', items: [{ key: 'b', text: '子' }] }], nodeKey: 'key', labelKey: 'text', childrenKey: 'items' })
    await settle(tree)
    expect(row(tree, 'b').querySelector('.ce-tree-label').textContent).toBe('子')
    tree.updateProps({ search: '子' })
    await settle(tree)
    expect(tree.renderList.map((n: any) => n.key)).toEqual(['a', 'b'])
  })
})

describe('ce-tree 键盘与 ARIA', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('可见行具备 treeitem ARIA，方向键跳过 disabled 并同步 activedescendant', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA })
    await settle(tree)
    const root = tree.shadowRoot.querySelector('.ce-tree')
    expect(root.getAttribute('role')).toBe('tree')
    expect(root.getAttribute('tabindex')).toBe('0')
    expect(row(tree, 1).getAttribute('aria-level')).toBe('1')
    expect(row(tree, 1).getAttribute('aria-expanded')).toBe('true')
    expect(row(tree, 3).getAttribute('aria-level')).toBe('3')
    expect(row(tree, 5).getAttribute('aria-disabled')).toBe('true')

    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
    expect(tree.activeNodeKey).toBe(6)
    expect(root.getAttribute('aria-activedescendant')).toBe(row(tree, 6).id)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    expect(tree.activeNodeKey).toBe(4)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }))
    expect(tree.activeNodeKey).toBe(1)
  })

  it('Left/Right 折叠展开或移动父/子，Enter 选择', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA })
    await settle(tree)
    const root = tree.shadowRoot.querySelector('.ce-tree')
    const selected: any[] = []
    tree.addEventListener('select', (e: any) => selected.push(e.detail.data.id))
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    expect(tree.activeNodeKey).toBe(1)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    expect(tree.activeNodeKey).toBe(2)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    expect(tree.expandedIdMap['2']).toBe(false)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    expect(tree.activeNodeKey).toBe(1)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    expect(tree.expandedIdMap['1']).toBe(false)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    expect(selected).toEqual([1])
  })

  it('showCheck 时 Space 走勾选，搜索后仍按可见启用项移动', async () => {
    const tree = mount()
    tree.updateProps({ data: DATA, showCheck: true, checkedKeys: [] })
    await settle(tree)
    const root = tree.shadowRoot.querySelector('.ce-tree')
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    root.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
    expect(tree.getCheckedKeys(false)).toEqual([1, 2, 3])
    tree.updateProps({ search: '六' })
    await settle(tree)
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
    expect(tree.activeNodeKey).toBe(6)
  })
})
