import { bind, classes, createRef, csscope, Csscope, emits, h, html, ifElse, model, prop, query, QueryCache, show, slot, state, styles, tag, Template, watch } from 'compelem'
import { ControlBox } from '../../../base/ControlBox'
import { ChevronDown } from '../../../icons/icons'
import { Tree, CheckType } from '../../datadisplay/tree/Tree'
import { Overlay } from '../../overlays/overlay/Overlay'
import { InputTag } from '../input/InputTag'
import { t } from '../../../locale'
import formStyle from '../style.scss?tmpl'

export type PickerKey = string | number
export interface PickerTag {
  token: string
  label: string
}

/** 标签身份保留原始 key/path 类型；显示文本始终另由数据解析。 */
export function pickerToken(value: unknown): string {
  return `ce-key:${JSON.stringify(value)}`
}

export function pickerEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => pickerEqual(item, b[index]))
  }
  return false
}

/** 按 nodeKey 查找数据路径，返回原始节点引用，不修改数据。 */
export function nodePath(data: Array<Record<string, any>>, nodeKey: string, childrenKey: string, key: PickerKey): Array<Record<string, any>> | null {
  for (const node of data ?? []) {
    if (String(node[nodeKey]) === String(key)) return [node]
    const children = node[childrenKey]
    if (Array.isArray(children) && children.length) {
      const path = nodePath(children, nodeKey, childrenKey, key)
      if (path) return [node, ...path]
    }
  }
  return null
}

/**
 * TreePicker/Cascader 共享的具体选择器外壳。
 *
 * 只组合 ControlBox、InputTag、Overlay 和 ce-tree：标签展示、浮层策略、模型写入、
 * 开合与表单事件在此统一；子树查找/勾选/展开仍由 ce-tree 负责。
 */
export abstract class PickerBase extends ControlBox {
  @prop({ type: Array }) data: Array<Record<string, any>> = []
  @prop nodeKey = 'id'
  @prop labelKey = 'label'
  @prop childrenKey = 'children'
  @prop multiple = false
  @prop filterable = true
  @prop loading = false
  @prop defaultExpandAll = false
  @prop expandOnClick = false
  @prop({ type: String }) checkType: CheckType = CheckType.Cascade
  @prop follow = true
  @prop placement = 'bottom-start'
  @prop closeOnClick = true
  @prop esc = true
  @prop maxHeight: number | string = '30vh'

  @state opened = false
  @state searchText = ''
  @state tags: Array<PickerTag> = []
  @state panelWidth = 240

  @query('ce-input-tag', QueryCache.ONCE)
  inputTag: InputTag
  @query('ce-overlay', QueryCache.ONCE)
  overlay: Overlay
  treePanel = createRef<Tree>()

  #panelEventOpen = false

  @csscope(Csscope.INNER)
  static get css() {
    return [formStyle]
  }

  get tree(): Tree | undefined {
    const element: HTMLElement | Tree | undefined = this.treePanel.current
    if (!element) return undefined
    let tree: Tree
    if (element instanceof Tree) {
      tree = element
    } else {
      // Overlay 迁移后可能仍是惰性 HTMLElement；连接并升级后再绑定事件。
      const lazy = element as HTMLElement
      customElements.upgrade(lazy)
      if (!(lazy instanceof Tree)) return undefined
      tree = lazy
    }
    if (tree.dataset.pickerEventsBound !== 'true') {
      tree.dataset.pickerEventsBound = 'true'
      // Overlay 把 Tree 移到 body 后，包装组件事件链不再可靠；直接监听原生自定义事件。
      tree.addEventListener('select', this.onTreeSelect.bind(this))
      tree.addEventListener('check', this.onTreeCheck.bind(this))
      tree.addEventListener('expand', this.onTreeExpand.bind(this))
    }
    return tree
  }

  protected abstract get treeSelectedKey(): PickerKey | null | undefined
  protected abstract get treeCheckedKeys(): Array<PickerKey> | undefined
  protected abstract refreshTags(): void
  protected abstract removeTagToken(token: string): void
  protected abstract revealTreeValue(): void
  protected abstract clearTreeValue(): void
  protected abstract changePayload(value: any): Record<string, any>
  protected abstract onTreeSelection(data: Record<string, any>): void
  protected abstract onTreeChecked(keys: Array<PickerKey>): void

  @watch('tags', { deep: true })
  watchTags() {
    // value 与展示文本分开同步；Overlay/惰性升级期间模板 prop effect 可能早于标签解析。
    this.nextTick(() => this.inputTag?.updateProps({
      value: this.inputValue,
      displayValues: this.tags.map(item => item.label),
    }))
  }

  @watch('value')
  watchValue() {
    this.refreshTags()
    this.nextTick(() => this.bindCustomTagClose())
    if (this.opened) this.syncTreeValue()
  }

  @watch('data', { deep: true })
  watchData() {
    this.refreshTags()
    this.nextTick(() => this.bindCustomTagClose())
    if (this.opened) this.syncTreeValue()
  }

  mounted(): void {
    this.refreshTags()
    this.nextTick(() => this.bindCustomTagClose())
  }

  /** combobox 语义透传到 InputTag 内最层原生 input。 */
  get __comboboxAria(): any {
    return {
      role: 'combobox',
      'aria-haspopup': 'tree',
      'aria-expanded': String(this.opened),
      'aria-label': this.label || null,
      'aria-disabled': String(!!this.disabled),
      'aria-required': String(!!this.required),
      'aria-invalid': String(!!this.error),
      'aria-autocomplete': this.filterable ? 'list' : null,
      'aria-controls': this.tree?.treeId || null,
    }
  }

  get inputValue(): string[] {
    return this.tags.map(item => item.token)
  }

  get emptyResult(): boolean {
    if (!this.data?.length) return true
    return !!this.searchText.trim() && !!this.tree && this.tree.renderList.length === 0
  }

  get panelStyle(): any {
    return {
      width: `${this.panelWidth}px`,
      'max-width': '100vw',
      'max-height': typeof this.maxHeight === 'number' ? `${this.maxHeight}px` : this.maxHeight,
      overflow: 'hidden',
      padding: '4px',
      'box-sizing': 'border-box',
    }
  }

  get treeStyle(): any {
    const max = typeof this.maxHeight === 'number' ? `${this.maxHeight}px` : this.maxHeight
    return { height: `min(280px, ${max})`, width: '100%' }
  }

  get stateStyle(): any {
    return {
      padding: '24px 12px',
      'text-align': 'center',
      color: 'var(--ce-color-text-secondary, var(--ce-color-text-desc))',
      'font-size': 'var(--ce-font-sm, 12px)',
    }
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
                <ce-tree
                  emit-native
                  ref="${this.treePanel}"
                  contextmenu="false"
                  round="false"
                  .data="${this.data}"
                  .node-key="${this.nodeKey}"
                  .label-key="${this.labelKey}"
                  .children-key="${this.childrenKey}"
                  .default-expand-all="${this.defaultExpandAll}"
                  ?expand-on-click="${this.expandOnClick}"
                  .show-check="${this.multiple}"
                  .check-type="${this.checkType}"
                  .selected-key="${this.treeSelectedKey}"
                  .checked-keys="${this.treeCheckedKeys}"
                  .search="${this.searchText}"
                  ${styles(this.treeStyle)}
                ></ce-tree>
              `)}
            `)}
          </div>
        </ce-overlay>
      </div>
    `;
  }

  customTagHTML(label: string, index: number, onClose: () => void): string {
    const fn = this.slotHooks.default
    if (!fn) return ''
    const nodes = this.getSubViewNodes(fn, label, index, onClose)
    const host = document.createElement('span')
    host.dataset.pickerTagIndex = String(index)
    host.append(...nodes)
    return host.innerHTML
  }

  /** 自定义标签经 html 序列化后补绑定关闭事件；内置标签由 InputTag 直接处理。 */
  private bindCustomTagClose(): void {
    this.inputTag?.shadowRoot?.querySelectorAll<HTMLElement>('[data-picker-tag-index]').forEach(wrapper => {
      const index = Number(wrapper.dataset.pickerTagIndex)
      wrapper.querySelectorAll<HTMLElement>('ce-tag[closable]').forEach(tag => {
        if (tag.dataset.pickerCloseBound) return
        tag.dataset.pickerCloseBound = 'true'
        tag.addEventListener('close', () => {
          const token = this.tags[index]?.token
          if (token) this.onTagClose(token)
        })
      })
    })
  }

  protected syncTreeValue(): void {
    const tree = this.tree
    if (!tree) return
    tree.toggleAttribute('expand-on-click', this.expandOnClick)
    tree.updateProps({
      data: this.data,
      nodeKey: this.nodeKey,
      labelKey: this.labelKey,
      childrenKey: this.childrenKey,
      defaultExpandAll: this.defaultExpandAll,
      expandOnClick: this.expandOnClick,
      showCheck: this.multiple,
      checkType: this.checkType,
      selectedKey: this.treeSelectedKey,
      checkedKeys: this.treeCheckedKeys,
      search: this.searchText,
    })
    this.revealTreeValue()
  }

  protected canInteract(): boolean {
    return !this.disabled && !this.readonly && !this.loading
  }

  protected onTreeSelect(input: Record<string, any> | CustomEvent): void {
    if (!this.canInteract()) return
    const obj = input instanceof CustomEvent ? input.detail : input
    this.onTreeSelection(obj.data)
  }

  protected onTreeCheck(): void {
    if (!this.canInteract()) return
    // getCheckedKeys(false) 是唯一权威；Cascader 再按 leaf 转 paths。
    this.onTreeChecked(this.tree?.getCheckedKeys(false) ?? [])
  }

  protected onTreeExpand(input: Record<string, any> | CustomEvent): void {
    const obj = input instanceof CustomEvent ? input.detail : input
    this.emit('expand', obj)
  }

  onBeforeOpen(): void {
    this.#panelEventOpen = true
    this.syncTreeValue()
  }

  onOverlayOpen(): void {
    this.opened = true
    this.emit('open')
    this.nextTick(() => {
      this.syncTreeValue()
      this.tree?.resetVirtualList()
      this.tree?.relocate()
      this.overlay?.relocate()
      this.revealTreeValue()
    })
  }

  onBeforeClose(obj: Record<string, any>): void {
    // composedPath 末尾是 window 等非 Node 目标，直接 contains 会抛 TypeError。
    const path = obj.event?.composedPath?.() as Array<EventTarget> | undefined
    if (path?.some(node => node instanceof Node && this.inputTag?.contains(node))) obj.cancel()
  }

  onOverlayClose(): void {
    this.finishClose()
  }

  onOverlayClosed(): void {
    this.finishClose()
  }

  private finishClose(): void {
    if (!this.#panelEventOpen) return
    this.#panelEventOpen = false
    this.opened = false
    this.searchText = ''
    this.refreshTags()
    this.nextTick(() => this.inputTag?.updateProps({ value: this.inputValue }))
    this.emit('close')
  }

  showPanel(): void {
    if (this.opened || this.disabled || this.readonly || this.loading) return
    this.refreshTags()
    this.syncTreeValue()
    this.opened = true
    this.panelWidth = Math.max(160, Math.round(this.getBoundingClientRect().width || 240))
    if (this.overlay) this.overlay.openBy(this.inputTag, this.placement)
    else this.nextTick(() => this.overlay?.openBy(this.inputTag, this.placement))
  }

  closePanel(): void {
    if (!this.opened && !this.#panelEventOpen) return
    this.opened = false
    this.overlay?.close()
    if (this.overlay && this.overlay.transiting < 0) this.finishClose()
  }

  togglePanel(): void {
    if (this.opened) this.closePanel()
    else {
      this.inputTag?.focus()
      this.showPanel()
    }
  }

  onCaretClick(): void {
    this.togglePanel()
  }

  onTriggerMouseDown(e: MouseEvent): void {
    if (e.button !== 0 || this.disabled || this.readonly || this.loading) return
    if ((e.target as HTMLElement).closest('.ce-input-close, .ce-picker-caret')) return
    if (!this.opened) this.showPanel()
  }

  onFilterInput(obj: Record<string, any>): void {
    if (!this.filterable || this.disabled || this.readonly || this.loading) return
    this.searchText = String(obj.value ?? '')
    if (!this.opened) this.showPanel()
  }

  onTriggerKeydown(obj: Record<string, any> | KeyboardEvent): void {
    const e = (obj instanceof KeyboardEvent ? obj : obj.event) as KeyboardEvent
    if (!e || e.isComposing || (e as any).keyCode === 229) return
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Enter':
      case ' ':
        e.preventDefault()
        e.stopPropagation()
        if (!this.opened) {
          this.showPanel()
          this.nextTick(() => this.tree?.onKeydown(e))
        } else {
          this.tree?.onKeydown(e)
        }
        break
      case 'Escape':
        if (this.opened) {
          e.preventDefault()
          e.stopPropagation()
          this.closePanel()
        }
        break
      case 'Tab':
        this.closePanel()
        break
    }
  }

  onFocus(obj: Record<string, any>, event?: Event): void {
    this.emit('focus', obj, event)
  }

  onBlur(obj: Record<string, any>, event?: Event): void {
    this.emit('blur', obj, event)
  }

  onTagClose(obj: Record<string, any> | string): void {
    if (!this.canInteract()) return
    const token = typeof obj === 'string' ? obj : obj.value
    if (typeof token !== 'string') return
    this.removeTagToken(token)
  }

  onClear(): void {
    if (!this.canInteract()) return
    const value = this.emptyValue
    this.commitValue(value)
    this.clearTreeValue()
    this.searchText = ''
    this.refreshTags()
    this.inputTag?.updateProps({ value: [] })
    this.emit('clear', { value })
  }

  protected commitValue(value: any): void {
    if (pickerEqual(this.value, value)) return
    this.updateProps({ value })
    this.emit('update:value', { value })
    this.refreshTags()
    this.nextTick(() => this.bindCustomTagClose())
    this.emit('change', { ...this.changePayload(value), value })
  }

  clear(): void {
    this.onClear()
  }

  open(): void {
    this.showPanel()
  }

  close(): void {
    this.closePanel()
  }

  setData(data: Array<Record<string, any>>): void {
    this.updateProps({ data })
  }
}
