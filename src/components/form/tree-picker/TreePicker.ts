import { csscope, Csscope, emits, prop, tag } from 'compelem'
import { CheckType } from '../../datadisplay/tree/Tree'
import { PickerBase, PickerKey, nodePath, pickerEqual, pickerToken } from '../picker/PickerBase'
import formStyle from '../style.scss?tmpl'
import style from './style.scss?tmpl'

export type TreePickerValue = PickerKey | Array<PickerKey> | null

/**
 * 树选择器。搜索、展开、勾选、键盘与虚拟滚动直接复用 ce-tree。
 *
 * @attrs
 *  data {Array<object>} 树数据，默认 []
 *  nodeKey {string} 节点键字段，默认 id
 *  labelKey {string} 节点文本字段，默认 label
 *  childrenKey {string} 子节点字段，默认 children
 *  multiple {boolean} 多选，默认 false
 *  checkType {string} 多选模式 leaf/independent/cascade，默认 cascade
 *  filterable {boolean} 输入过滤树节点，默认 true
 *  loading {boolean} 加载状态，默认 false
 *  clearable {boolean} 允许清除，默认 false
 *  defaultExpandAll {boolean} 默认展开全部，默认 false
 *  value {string|number|Array<string|number>|null} model；单选为 key，多选为 key 数组
 *  follow {boolean} 浮层跟随触发框，默认 true
 *  placement {string} 浮层位置，默认 bottom-start
 *  closeOnClick {boolean} 点击外部关闭，默认 true
 *  esc {boolean} Escape 关闭，默认 true
 *  maxHeight {number|string} 面板最大高度，默认 30vh
 *
 * @events
 *  update:value({value}) 模型更新
 *  change({value,label,labels,node,nodes}) 选择、关闭标签或清除；node/nodes 为原始数据
 *  clear({value}) 清除
 *  open() 浮层打开
 *  close() 浮层关闭
 *  expand({node,data,expanded}) 树节点展开/收起
 *
 * @slots
 *  default(label,index,onClose) 自定义已选标签
 *  append 触发框追加内容
 *
 * @methods
 *  getNode(key?) 获取 {node,data}；省略 key 时取当前选中项
 *  clear() 清除
 *  open() 打开
 *  close() 关闭
 */
@emits('update:value', 'change', 'clear', 'open', 'close', 'expand', 'focus', 'blur')
@tag('ce-tree-picker')
export class TreePicker extends PickerBase {
  @prop({ type: [String, Number, Array], model: true, attribute: false }) value: TreePickerValue = null

  @csscope(Csscope.INNER)
  static get css() {
    return [formStyle, style]
  }

  get emptyValue(): null | [] {
    return this.multiple ? [] : null
  }

  protected get treeSelectedKey(): PickerKey | null | undefined {
    if (this.multiple) return undefined
    return this.value == null || Array.isArray(this.value) ? null : this.value
  }

  protected get treeCheckedKeys(): Array<PickerKey> | undefined {
    return this.multiple ? (Array.isArray(this.value) ? [...this.value] : []) : undefined
  }

  private selectedKeys(): Array<PickerKey> {
    if (this.value == null) return []
    return Array.isArray(this.value) ? [...this.value] : [this.value]
  }

  protected refreshTags(): void {
    this.tags = this.selectedKeys().map(key => {
      const node = this.getNode(key)?.data
      return { token: pickerToken(key), label: node ? String(node[this.labelKey] ?? key) : '' }
    })
  }

  protected changePayload(value: TreePickerValue): Record<string, any> {
    const keys = value == null ? [] : Array.isArray(value) ? value : [value]
    const nodes = keys.map(key => nodePath(this.data, this.nodeKey, this.childrenKey, key)?.slice(-1)[0]).filter(Boolean) as Array<Record<string, any>>
    const labels = nodes.map(node => String(node[this.labelKey] ?? ''))
    return {
      label: this.multiple ? labels : labels[0] ?? '',
      labels,
      node: nodes[0] ?? null,
      nodes,
    }
  }

  protected removeTagToken(token: string): void {
    const key = JSON.parse(token.slice('ce-key:'.length)) as PickerKey
    if (this.multiple) {
      const values = (Array.isArray(this.value) ? this.value : []).filter(item => !pickerEqual(item, key))
      this.commitValue(values)
    } else {
      this.commitValue(null)
    }
  }

  protected revealTreeValue(): void {
    const keys = this.selectedKeys()
    const ancestors: Array<PickerKey> = []
    for (const key of keys) {
      const path = nodePath(this.data, this.nodeKey, this.childrenKey, key)
      path?.slice(0, -1).forEach(node => ancestors.push(node[this.nodeKey]))
    }
    if (ancestors.length) this.tree?.expandToNodes(ancestors)
    if (keys.length) this.tree?.revealNode(keys[0])
  }

  protected clearTreeValue(): void {
    this.tree?.updateProps({ selectedKey: null, checkedKeys: this.multiple ? [] : undefined })
    this.tree?.clearSelection()
    if (this.multiple) this.tree?.setCheckedKeys([])
  }

  protected onTreeSelection(data: Record<string, any>): void {
    if (this.multiple || !data || data.disabled) return
    this.commitValue(data[this.nodeKey])
    this.closePanel()
  }

  protected onTreeChecked(keys: Array<PickerKey>): void {
    if (!this.multiple) return
    // ce-tree getCheckedKeys(false) 是权威，Cascade 下包含父节点与叶子。
    this.commitValue([...keys])
  }

  getNode(key?: PickerKey): { node: HTMLElement | null; data: Record<string, any> } | null {
    const target = key ?? (Array.isArray(this.value) ? this.value[0] : this.value)
    if (target == null) return null
    const found = this.tree?.getNode(target)
    if (found) return found as { node: HTMLElement | null; data: Record<string, any> }
    const data = nodePath(this.data, this.nodeKey, this.childrenKey, target)?.slice(-1)[0]
    return data ? { node: null, data } : null
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ce-tree-picker': TreePicker
  }
}
