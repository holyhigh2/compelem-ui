import { bind, classes, csscope, Csscope, emits, forEach, h, html, ifElse, model, prop, show, slot, state, styles, tag, Template } from 'compelem'
import { ChevronDown, ChevronRight } from '../../../icons/icons'
import { t } from '../../../locale'
import { PickerBase, PickerKey, nodePath, pickerEqual, pickerToken } from '../picker/PickerBase'
import formStyle from '../style.scss?tmpl'
import panelStyle from './panel.scss?tmpl'
import style from './style.scss?tmpl'

export type CascaderPath = Array<PickerKey>
export type CascaderValue = CascaderPath | Array<CascaderPath> | null

interface CascaderSearchItem {
  nodes: Array<Record<string, any>>
  path: CascaderPath
}

/**
 * 级联选择器。按层级展开子面板（每级一列），单选点叶子立即提交，多选勾选后点"确定"提交。
 * 勾选父级等于级联勾选整棵子树，父级显示半选；搜索以扁平路径结果展示。
 *
 * @attrs
 *  data {Array<object>} 级联数据，常规字段 value/label/children/disabled，默认 []
 *  nodeKey {string} 节点键字段，默认 value
 *  labelKey {string} 节点文本字段，默认 label
 *  childrenKey {string} 子节点字段，默认 children
 *  multiple {boolean} 多选，默认 false
 *  filterable {boolean} 搜索匹配路径，默认 true
 *  loading {boolean} 加载状态，默认 false
 *  clearable {boolean} 允许清除，默认 false
 *  value {Array<string|number>|Array<Array<string|number>>|null} model；单选为 path，多选为 leaf paths
 *  follow {boolean} 浮层跟随触发框，默认 true
 *  placement {string} 浮层位置，默认 bottom-start
 *  closeOnClick {boolean} 点击外部关闭，默认 true
 *  esc {boolean} Escape 关闭，默认 true
 *  maxHeight {number|string} 面板最大高度，默认 30vh
 *
 * @events
 *  update:value({value}) 模型更新
 *  change({value,labels,nodes,paths}) labels 为完整路径文本，nodes 为叶子数据，paths 保留原始 key 类型
 *  clear({value}) 清除
 *  open() 浮层打开
 *  close() 浮层关闭
 *
 * @slots
 *  default(label,index,onClose) 自定义已选标签
 *  append 触发框追加内容
 *
 * @methods
 *  getPath(keyOrPath) 按 key 或 path 解析完整节点路径，未找到返回 null
 *  clear() 清除
 *  open() 打开
 *  close() 关闭
 */
@emits('update:value', 'change', 'clear', 'open', 'close', 'focus', 'blur')
@tag('ce-cascader')
export class Cascader extends PickerBase {
  @prop({ type: [String, Number, Array], model: true, attribute: false }) value: CascaderValue = null
  @prop nodeKey = 'value'

  /** 当前展开的导航路径（每级一个 key），决定右侧出现哪些列。 */
  @state activePath: CascaderPath = []
  /** 多选待确认的叶子路径；勾选父级会展开为其下全部可用叶子。 */
  @state checkedPaths: Array<CascaderPath> = []
  /** 键盘高亮节点，位于最后一列。 */
  @state cursorKey: PickerKey | null = null

  @csscope(Csscope.GLOBAL)
  static get globalCss() {
    return panelStyle
  }

  @csscope(Csscope.INNER)
  static get css() {
    return [formStyle, style]
  }

  get emptyValue(): [] | null {
    return this.multiple ? [] : null
  }

  get isSearching(): boolean {
    return !!this.searchText.trim()
  }

  /** 分栏面板需要容纳多列，覆盖基础的定宽约束。 */
  get panelStyle(): any {
    const max = typeof this.maxHeight === 'number' ? `${this.maxHeight}px` : this.maxHeight
    return {
      'min-width': `${this.panelWidth}px`,
      width: 'max-content',
      'max-width': 'calc(100vw - 16px)',
      'max-height': max,
      overflow: 'hidden',
      padding: '4px',
      'box-sizing': 'border-box',
      display: 'flex',
      'flex-direction': 'column',
    }
  }

  /** 搜索结果为空时沿用基础空态，而不是依赖子树的 renderList。 */
  get emptyResult(): boolean {
    if (!this.data?.length) return true
    if (!this.isSearching) return false
    return this.searchMatches(this.searchText.trim()).length === 0
  }

  private paths(): Array<CascaderPath> {
    if (this.value == null) return []
    if (!this.multiple) return Array.isArray(this.value) && !Array.isArray(this.value[0]) ? [[...(this.value as CascaderPath)]] : []
    return Array.isArray(this.value) ? this.value.filter(Array.isArray).map(path => [...path]) : []
  }

  /** 逐级按 nodeKey 解析，避免仅凭叶子 key 在不同分支间误判路径。 */
  private resolvePath(path: Array<PickerKey>): Array<Record<string, any>> | null {
    if (!path.length) return null
    let level = this.data ?? []
    const nodes: Array<Record<string, any>> = []
    for (const key of path) {
      const node = level.find(item => String(item[this.nodeKey]) === String(key))
      if (!node) return null
      nodes.push(node)
      level = Array.isArray(node[this.childrenKey]) ? node[this.childrenKey] : []
    }
    return nodes
  }

  private pathLabel(path: Array<Record<string, any>>): string {
    return path.map(node => String(node[this.labelKey] ?? '')).join(' / ')
  }

  private hasChildren(node: Record<string, any>): boolean {
    const children = node?.[this.childrenKey]
    return Array.isArray(children) && children.length > 0
  }

  /** 由导航路径派生各列数据：第 0 列是根，之后每级是上一级选中节点的子节点。 */
  private columns(): Array<Array<Record<string, any>>> {
    const columns: Array<Array<Record<string, any>>> = [this.data ?? []]
    let level = this.data ?? []
    for (const key of this.activePath) {
      const node = level.find(item => String(item[this.nodeKey]) === String(key))
      const children = node?.[this.childrenKey]
      if (!Array.isArray(children) || !children.length) break
      columns.push(children)
      level = children
    }
    return columns
  }

  private nodePathAt(node: Record<string, any>, level: number): CascaderPath {
    return [...this.activePath.slice(0, level), node[this.nodeKey]]
  }

  /** 展开节点下全部可用叶子路径；节点本身是叶子时返回其路径。 */
  private leafPathsOf(node: Record<string, any>, path: CascaderPath, out: Array<CascaderPath> = []): Array<CascaderPath> {
    if (!this.hasChildren(node)) {
      out.push(path)
      return out
    }
    for (const child of node[this.childrenKey]) {
      if (child?.disabled) continue
      this.leafPathsOf(child, [...path, child[this.nodeKey]], out)
    }
    return out
  }

  private isCheckedPath(path: CascaderPath): boolean {
    return this.checkedPaths.some(item => pickerEqual(item, path))
  }

  private checkState(node: Record<string, any>, level: number): { checked: boolean; indeterminate: boolean } {
    if (!this.multiple) return { checked: false, indeterminate: false }
    const path = this.nodePathAt(node, level)
    if (!this.hasChildren(node)) return { checked: this.isCheckedPath(path), indeterminate: false }
    const leaves = this.leafPathsOf(node, path)
    if (!leaves.length) return { checked: false, indeterminate: false }
    const count = leaves.filter(item => this.isCheckedPath(item)).length
    return { checked: count === leaves.length, indeterminate: count > 0 && count < leaves.length }
  }

  /** 外部 value 可能含父级路径，统一展开为叶子路径便于勾选态推导。 */
  private normalizePaths(paths: Array<CascaderPath>): Array<CascaderPath> {
    const out: Array<CascaderPath> = []
    const seen = new Set<string>()
    for (const path of paths) {
      const nodes = this.resolvePath(path)
      const last = nodes?.[nodes.length - 1]
      if (!nodes || !last) continue
      const leaves = this.hasChildren(last) ? this.leafPathsOf(last, nodes.map(node => node[this.nodeKey])) : [[...path]]
      for (const leaf of leaves) {
        const token = pickerToken(leaf)
        if (seen.has(token)) continue
        seen.add(token)
        out.push(leaf)
      }
    }
    return out
  }

  private syncPanelState(): void {
    const paths = this.paths()
    this.checkedPaths = this.multiple ? this.normalizePaths(paths) : []
    const base = (this.multiple ? this.checkedPaths[0] : paths[0]) ?? []
    this.activePath = [...base]
    this.cursorKey = null
  }

  private togglePath(node: Record<string, any>, path: CascaderPath): void {
    if (!this.multiple || !this.canInteract() || node.disabled) return
    const leaves = this.leafPathsOf(node, path)
    if (!leaves.length) return
    const allChecked = leaves.every(item => this.isCheckedPath(item))
    const rest = this.checkedPaths.filter(item => !leaves.some(leaf => pickerEqual(leaf, item)))
    this.checkedPaths = allChecked ? rest : [...rest, ...leaves]
  }

  private toggleCheck(node: Record<string, any>, level: number): void {
    this.togglePath(node, this.nodePathAt(node, level))
  }

  private onOptionClick(node: Record<string, any>, level: number): void {
    if (!this.canInteract() || node.disabled) return
    const path = this.nodePathAt(node, level)
    if (this.hasChildren(node)) {
      this.activePath = path
      this.cursorKey = null
      return
    }
    if (this.multiple) {
      this.activePath = path
      this.togglePath(node, path)
      return
    }
    this.commitValue(path)
    this.closePanel()
  }

  private onConfirm(): void {
    if (!this.canInteract()) return
    this.commitValue(this.checkedPaths.map(path => [...path]))
    this.closePanel()
  }

  private searchMatches(query: string): Array<CascaderSearchItem> {
    const keyword = query.toLowerCase()
    const out: Array<CascaderSearchItem> = []
    const walk = (nodes: Array<Record<string, any>>, base: Array<Record<string, any>>) => {
      for (const node of nodes ?? []) {
        const nodesPath = [...base, node]
        if (String(node[this.labelKey] ?? '').toLowerCase().includes(keyword)) {
          out.push({ nodes: nodesPath, path: nodesPath.map(item => item[this.nodeKey]) })
        }
        if (Array.isArray(node[this.childrenKey])) walk(node[this.childrenKey], nodesPath)
      }
    }
    walk(this.data ?? [], [])
    return out
  }

  private onSearchPick(item: CascaderSearchItem): void {
    if (!this.canInteract()) return
    const node = item.nodes[item.nodes.length - 1]
    if (node.disabled) return
    this.activePath = [...item.path]
    this.cursorKey = node[this.nodeKey]
    if (this.multiple) {
      this.togglePath(node, item.path)
      return
    }
    this.commitValue([...item.path])
    this.closePanel()
  }

  private moveCursor(delta: number): void {
    const columns = this.columns()
    const column = columns[columns.length - 1] ?? []
    if (!column.length) return
    let index = column.findIndex(node => this.cursorKey != null && String(node[this.nodeKey]) === String(this.cursorKey))
    if (index < 0) index = delta > 0 ? 0 : column.length - 1
    else index = Math.min(column.length - 1, Math.max(0, index + delta))
    while (column[index]?.disabled && index + delta >= 0 && index + delta < column.length) index += delta
    this.cursorKey = column[index]?.[this.nodeKey] ?? null
  }

  private cursorNode(): { node: Record<string, any>; level: number } | null {
    const columns = this.columns()
    const level = columns.length - 1
    const column = columns[level] ?? []
    const node = column.find(item => this.cursorKey != null && String(item[this.nodeKey]) === String(this.cursorKey)) ?? column.find(item => !item.disabled)
    return node ? { node, level } : null
  }

  onTriggerKeydown(obj: Record<string, any> | KeyboardEvent): void {
    const e = (obj instanceof KeyboardEvent ? obj : obj.event) as KeyboardEvent
    if (!e || e.isComposing || (e as any).keyCode === 229) return
    if (!this.opened) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        e.stopPropagation()
        this.inputTag?.focus()
        this.showPanel()
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        e.stopPropagation()
        this.moveCursor(1)
        break
      case 'ArrowUp':
        e.preventDefault()
        e.stopPropagation()
        this.moveCursor(-1)
        break
      case 'ArrowRight': {
        e.preventDefault()
        e.stopPropagation()
        const current = this.cursorNode()
        if (current?.node && this.hasChildren(current.node)) {
          this.activePath = this.nodePathAt(current.node, current.level)
          this.cursorKey = null
        }
        break
      }
      case 'ArrowLeft':
        e.preventDefault()
        e.stopPropagation()
        if (this.activePath.length) {
          this.cursorKey = this.activePath[this.activePath.length - 1]
          this.activePath = this.activePath.slice(0, -1)
        }
        break
      case 'Enter':
      case ' ': {
        e.preventDefault()
        e.stopPropagation()
        const current = this.cursorNode()
        if (current?.node) this.onOptionClick(current.node, current.level)
        break
      }
      case 'Escape':
        e.preventDefault()
        e.stopPropagation()
        this.closePanel()
        break
      case 'Tab':
        this.closePanel()
        break
    }
  }

  private isActiveNode(node: Record<string, any>, level: number): boolean {
    return this.activePath[level] != null && String(this.activePath[level]) === String(node[this.nodeKey])
  }

  private isCursorNode(node: Record<string, any>, level: number): boolean {
    const columns = this.columns()
    return level === columns.length - 1 && this.cursorKey != null && String(this.cursorKey) === String(node[this.nodeKey])
  }

  private isMatchLabel(node: Record<string, any>): boolean {
    return String(node[this.labelKey] ?? '').toLowerCase().includes(this.searchText.trim().toLowerCase())
  }

  private renderColumns(): Template {
    return h`
      <div class="ce-cascader-columns">
        ${forEach(this.columns(), (column, level) => level, (column, level) => h`
          <ul class="ce-cascader-column" role="listbox" aria-level="${level + 1}">
            ${forEach(column, node => String(node[this.nodeKey]), node => h`
              <li
                role="option"
                class="ce-cascader-option"
                ${classes({
                  'is-active': this.isActiveNode(node, level),
                  'is-checked': this.checkState(node, level).checked,
                  'is-indeterminate': this.checkState(node, level).indeterminate,
                  'is-disabled': !!node.disabled,
                  'is-cursor': this.isCursorNode(node, level),
                })}
                aria-selected="${String(this.isActiveNode(node, level))}"
                aria-disabled="${String(!!node.disabled)}"
                @click="${() => this.onOptionClick(node, level)}"
              >
                ${ifElse(this.multiple, () => h`
                  <ce-checkbox
                    class="ce-cascader-check"
                    .checked="${this.checkState(node, level).checked}"
                    .indeterminate="${this.checkState(node, level).indeterminate}"
                    ?disabled="${!!node.disabled}"
                    @change="${() => this.toggleCheck(node, level)}"
                    @click.stop
                  ></ce-checkbox>
                `, () => h``)}
                <span class="ce-cascader-label">${String(node[this.labelKey] ?? '')}</span>
                ${ifElse(this.hasChildren(node), () => h`<ce-icon class="ce-cascader-arrow" size="sm" .svg="${ChevronRight}"></ce-icon>`, () => h``)}
              </li>
            `)}
          </ul>
        `)}
      </div>
    `
  }

  private renderSearch(): Template {
    return h`
      <ul class="ce-cascader-search">
        ${forEach(this.searchMatches(this.searchText.trim()), item => pickerToken(item.path), item => h`
          <li
            class="ce-cascader-search-item"
            ${classes({ 'is-disabled': !!item.nodes[item.nodes.length - 1]?.disabled })}
            @click="${() => this.onSearchPick(item)}"
          >
            ${forEach(item.nodes, (node, index) => index, (node, index) => h`
              ${ifElse(index > 0, () => h`<span class="ce-cascader-search-sep">/</span>`, () => h``)}
              <span
                class="ce-cascader-search-label"
                ${classes({ 'is-match': this.isMatchLabel(node) })}
              >${String(node[this.labelKey] ?? '')}</span>
            `)}
          </li>
        `)}
      </ul>
    `
  }

  render(): Template {
    return h`
      <div class="ce-picker" ${classes({ 'is-disabled': this.disabled, 'is-open': this.opened })}>
        <ce-input-tag
          inside
          .trigger="${'Never'}"
          ?hide-input="${!this.multiple && !this.filterable}"
          ?active="${this.opened}"
          ?clearable="${this.clearable}"
          ?disabled="${this.disabled || this.loading}"
          ?readonly="${this.readonly || !this.filterable}"
          align="${this.align}"
          placeholder="${String(this.placeholder ?? '')}"
          .value="${this.inputValue}"
          .display-values="${this.tags.map(item => item.label)}"
          .required="${this.required}"
          .error="${this.error}"
          .error-message="${this.errorMessage}"
          .hint="${this.hint}"
          .hide-hint="${this.hideHint}"
          ${bind({
            appearance: this.appearance,
            color: this.color,
            size: this.size,
            round: this.round,
            loading: this.loading,
            label: this.label,
            ...this.__comboboxAria,
          })}
          @mousedown="${this.onTriggerMouseDown}"
          @input="${this.onFilterInput}"
          @keydown="${this.onTriggerKeydown}"
          @focus="${this.onFocus}"
          @blur="${this.onBlur}"
          @clear="${this.onClear}"
          @close="${this.onTagClose}"
        >
          ${ifElse(!!this.slotHooks.default, () => h`
            ${slot((token: string, index: number, onClose: () => void) => h`
              ${html(this.customTagHTML(this.tags.find(item => item.token === token)?.label ?? '', index, onClose))}
            `)}
          `, () => h``)}
          <slot name="append"></slot>
          ${ifElse(this.loading, () => h`
            <ce-progress-circular slot="append" class="ce-picker-caret" r="9" width="3" indeterminate="true" @mousedown.stop></ce-progress-circular>
          `, () => h`
            <ce-icon slot="append" class="ce-picker-caret" size="${this.size}" .svg="${ChevronDown}"
              ${show(!this.clearable || this.value == null || (Array.isArray(this.value) && !this.value.length))}
              @mousedown.stop @click.prevent="${this.onCaretClick}"></ce-icon>
          `)}
        </ce-input-tag>
        <ce-overlay
          surface
          close-on-click="${this.closeOnClick}"
          backdrop="false"
          placement="${this.placement}"
          esc="${this.esc}"
          .follow="${this.follow}"
          @beforeopen="${this.onBeforeOpen}"
          @open="${this.onOverlayOpen}"
          @beforeclose="${this.onBeforeClose}"
          @close="${this.onOverlayClose}"
          @closed="${this.onOverlayClosed}"
          ${model(this.opened, 'visible')}
        >
          <div class="ce-picker-panel" ${styles(this.panelStyle)}>
            ${ifElse(this.loading, () => h`<div class="ce-picker-state" ${styles(this.stateStyle)}>${t('picker.loading')}</div>`, () => h`
              ${ifElse(this.emptyResult, () => h`<div class="ce-picker-state" ${styles(this.stateStyle)}>${t('picker.empty')}</div>`, () => h`
                <div class="ce-cascader">
                  ${ifElse(this.isSearching, () => this.renderSearch(), () => this.renderColumns())}
                  ${ifElse(this.multiple, () => h`
                    <div class="ce-cascader-footer">
                      <button type="button" class="ce-cascader-confirm" @click="${this.onConfirm}">${t('actions.confirm')}</button>
                    </div>
                  `, () => h``)}
                </div>
              `)}
            `)}
          </div>
        </ce-overlay>
      </div>
    `
  }

  protected get treeSelectedKey(): PickerKey | null | undefined {
    return undefined
  }

  protected get treeCheckedKeys(): Array<PickerKey> | undefined {
    return undefined
  }

  protected refreshTags(): void {
    this.tags = this.paths().map(path => {
      const nodes = this.resolvePath(path)
      return { token: pickerToken(path), label: nodes ? this.pathLabel(nodes) : '' }
    })
  }

  protected changePayload(value: CascaderValue): Record<string, any> {
    const paths = value == null ? [] : this.multiple ? value as Array<CascaderPath> : [value as CascaderPath]
    const resolved = paths.map(path => this.resolvePath(path)).filter(Boolean) as Array<Array<Record<string, any>>>
    return {
      labels: resolved.map(path => this.pathLabel(path)),
      nodes: resolved.map(path => path[path.length - 1]),
      paths: resolved.map(path => path.map(node => node[this.nodeKey])),
    }
  }

  protected removeTagToken(token: string): void {
    const path = JSON.parse(token.slice('ce-key:'.length)) as CascaderPath
    if (this.multiple) this.commitValue(this.paths().filter(item => !pickerEqual(item, path)))
    else this.commitValue(null)
  }

  /** 打开或 value 变化时，用受控值重置导航路径与待确认勾选。 */
  protected syncTreeValue(): void {
    this.syncPanelState()
  }

  protected revealTreeValue(): void {}

  protected clearTreeValue(): void {
    this.checkedPaths = []
    this.activePath = []
    this.cursorKey = null
  }

  protected onTreeSelection(): void {}

  protected onTreeChecked(): void {}

  getPath(keyOrPath: PickerKey | CascaderPath): Array<Record<string, any>> | null {
    if (Array.isArray(keyOrPath)) return this.resolvePath(keyOrPath)
    return nodePath(this.data, this.nodeKey, this.childrenKey, keyOrPath)
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ce-cascader': Cascader
  }
}
