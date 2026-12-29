import { bind, classes, computed, csscope, Csscope, emits, forEach, h, html, ifElse, ifTrue, prop, query, QueryCache, show, slot, state, tag, Template, watch } from "compelem";
import { each, find, isArray, isBlank, isEmpty, isNumeric, isObject, isString, kebabCase, slice, size, toString } from "myfx";
import { ControlBox } from "../../../base/ControlBox";
import { Check } from "../../../icons/defs/Check";
import { ChevronDown } from "../../../icons/defs/ChevronDown";
import { PickerOption, PickerPanel, PickerRow } from "../../picker/picker-panel/PickerPanel";
import { filterPickerRows, toPickerRows } from "../../picker/picker-panel/rows";
import { computePopupRect } from "../../picker/picker-panel/position";
import { InputTag } from "../input/InputTag";
import { nodesToHTML } from "../../../utils/utils";
import { activateLayer, deactivateLayer } from "../../overlays/overlay/layerHost";
import panelStyle from "../../picker/picker-panel/panel.scss?tmpl";
import formStyle from "../style.scss?tmpl";
import style from "./style.scss?tmpl";

/** 面板宽度 buffer：勾选图标 + gap + 行左右内距 + 面板内边距，单位 rem */
const PANEL_WIDTH_BUFFER_REM = 4.5;
/** 模块级共享的离屏 canvas，避免每次测量都新建 */
let _measureCtx: CanvasRenderingContext2D | null | undefined;
function measureCtx(): CanvasRenderingContext2D | null {
  if (_measureCtx === undefined) {
    _measureCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  }
  return _measureCtx;
}
function rootFontSize(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
}
let seq = 0

/**
 * 下拉选择框，支持多选（仅逗号分隔）
 * @attrs
 *  data {array|object} 列表数组，格式[{value,label,selected}]。如果值类型为对象表示分组数据，格式 {groupLabel: [{value,label,selected}]}
 *  multiple {boolean} 是否可多选，默认false
 *  tags {boolean} 是否以标签形式显示，默认false
 *  limit {number} 多选时允许的最大项，小于1表示不限制。默认0
 *  clearable {boolean} 是否可清除，默认 false
 *  filterable {boolean} 是否可过滤，默认 false
 *  maxHeight {number} 弹出列表最大显示高度，超过会显示滚动条，默认30vh
 *  maxWidth {number} 弹出列表最大显示宽度，默认100%
 *  minWidth {number|string} 弹出列表最小宽度，保证最短选项也能显示全。默认100px；传数值按px，传字符串可带单位（如 '8rem'）
 *  panelWidth {number|string} 弹出列表宽度，与选择框宽度相互独立；不设置时按内容自适应（clamp(内容宽度, minWidth, maxWidth)）
 *  loading {boolean} 显示加载状态
 *  collapse-items {number} 折叠选项，在显示项超过数字后仅显示计数。小于1时无效，默认0
 *
 *  value {string|string[]} model属性，受控
 *  多选（multiple）支持 Shift + 点击区间连选：以最近一次普通点击项为锚点，区间对齐锚点选中态（重开面板重置）
 * @events
 *  change({label,value})
 *  close() 选择框关闭时触发
 * @slots
 *  default 内部可使用option标签自定义内容样式
 *  option(data) 列表选项插槽，data 为原始数据项（含 value/label/disabled 及 data 里的自定义字段，如 avatar）
 *  tag(data) 当tags为true时，选中项插槽，data 同上，按选中位置取对应项（同名项不会串号）；
 *            插槽只定义外观，移除按钮由组件渲染并在悬浮时显形，不要在插槽里再加 closable 标签
 *  append 输入框右侧附加内容，与下拉箭头并排（放放大镜、加载图标等）
 *
 * @author holyhigh2
 */
@emits('change', 'close', 'update:value')
@tag("ce-select")
export class Select extends ControlBox {
  changeDisplay(stateName: string, enabled: boolean): void {
    this.plaintext = enabled
  }
  @query('ce-input-tag', QueryCache.ONCE)
  input: InputTag

  @query('.ce-picker-panel__viewport')
  viewportEl: HTMLElement

  /** 同 tick 内防止「转发 + 冒泡」把一次 × 当成两次删除 */
  private __tagClosing = false
  /** Shift 连选锚点：最近一次普通点击的选项，每轮打开面板重置；无锚点时 Shift 点击退化为普通点击 */
  private __rangeAnchor: { value: any } | null = null

  //////////////////////////////////// props
  @prop({ type: [Array, Object] }) data: Array<Record<string, any>> | Record<string, Array<Record<string, any>>> = [];
  @prop clearable = false;
  @prop tags = false;
  @prop multiple = false;
  @prop filterable = false;
  @prop loading = false;
  @prop maxHeight = '30vh';
  @prop maxWidth = '100%';
  /**
   * 下拉面板最小宽度。取一个能保证最短选项显示全的下限即可（默认 100px），
   * 不应跟随输入框宽度 —— 否则输入框被 flex 拉伸或被 tags 撑宽时，
   * 面板会被撑出大片透明命中死区、遮挡相邻控件。
   */
  @prop({ type: [Number, String] }) minWidth: number | string = 100;
  /**
   * 弹出面板宽度。数值按 px，字符串可带单位（如 '20rem'）。
   * 不设置时按内容自适应：clamp(内容宽度, minWidth, maxWidth)。
   * 选择框自身的宽度请在 ce-select 上设置样式（如 style="width: calc(var(--ce-space-16) * 5)"），
   * 面板宽度只由本属性 / minWidth / maxWidth 决定，不与选择框宽度对齐。
   */
  @prop({ type: [Number, String] }) panelWidth: number | string = '';
  @prop({ type: Number }) popHeight: number;
  @prop limit = 0;
  @prop({ type: [String, Array, Number], model: true }) value = '';
  @prop collapseItems = 0
  /**
   * 打开期间是否跟随触发元素滚动 / 窗口缩放实时重算位置，默认跟随。
   */
  @prop follow = true

  @state selectLabel: string | string[];
  @state opened = false
  @state __plusCount: number = 0;
  @state __r = 0
  /** 面板内搜索框的关键字（filterable 时生效） */
  @state filterValue = ''
  /** 面板 fixed 定位的内联样式 */
  @state popupStyle = ''
  /** 默认插槽里的 option / optgroup 被解析成的行 */
  @state slotRows: PickerRow[] = []

  /** 候选面板内核：行模型、索引、键盘、虚拟化窗口都由它负责 */
  readonly panel = new PickerPanel({
    idPrefix: `ce-select-${++seq}`,
    requestUpdate: () => this.forceUpdate(),
  })

  /** 已进入 top-layer 的面板节点；关闭/卸载时必须先退出再拆模板 */
  private panelLayerEl: HTMLElement | null = null

  @csscope(Csscope.INNER)
  static get css() {
    return [formStyle, style, panelStyle];
  }

  /////////////////////////////////// watches
  @watch('data', { deep: true })
  watchData(nv: any, ov: any) {
    this.syncRows()
    this.calcInitValue()
  }
  @watch('value')
  watchValue(nv: any, ov: any) {
    if (!isObject(nv) && nv === ov) return;
    this.calcInitValue()
  }
  @watch('filterValue')
  watchFilter() {
    this.panel.activeIndex = 0
    this.syncRows()
  }
  @watch(['multiple', 'limit'], { immediate: true })
  watchMulti() {
    this.syncRows()
  }

  /**
   * 内容自然宽度：用 canvas 量出最长选项文本宽度，再加勾选图标 + 左右内距的 buffer。
   */
  @computed
  get contentWidth(): number {
    let textW = 0
    const labels = this.sourceRows.map((row: any) => row.type === 'option' ? toString(row.option.label ?? '') : '')
    if (labels.length) {
      const ctx = measureCtx()
      if (ctx) {
        // 用组件的真实字体测量，避免字号/字体差异导致宽度偏差
        ctx.font = getComputedStyle(this).font || '14px sans-serif'
        for (const label of labels) {
          const w = ctx.measureText(label).width
          if (w > textW) textW = w
        }
      }
    }
    // 勾选图标(约1rem) + gap + 行左右内距(2×spacing-md) + 面板内边距(buffer)
    return Math.ceil(textW) + PANEL_WIDTH_BUFFER_REM * rootFontSize()
  }

  /**
   * 面板最终宽度 = clamp(内容宽度, minWidth, maxWidth)，取整为 px。
   * maxWidth 默认 '100%'——此时不封顶（跟随内容）；传数值或带单位字符串才封顶。
   */
  /** 面板最小宽度（px）：filterable 时面板里要放搜索框，太窄不利于输入 */
  get minPanelWidth(): number {
    const base = this.px(this.minWidth, 100)
    return this.filterable ? Math.max(base, 200) : base
  }

  @computed
  get panelWidthCss(): string {
    // attribute 传来的数字是字符串，必须补 px；带单位字符串（rem/vw/%）原样保留
    if (!isBlank(this.panelWidth)) {
      return isNumeric(this.panelWidth) ? `${this.px(this.panelWidth, 0)}px` : toString(this.panelWidth)
    }
    const w = `${this.contentWidth}px`
    const min = `${this.minPanelWidth}px`
    // '100%' / 空值视为不封顶；数值与带单位字符串才裁上限
    if (!isBlank(this.maxWidth) && this.maxWidth !== '100%') {
      const max = isNumeric(this.maxWidth) ? `${this.px(this.maxWidth, 0)}px` : toString(this.maxWidth)
      return `clamp(${min}, ${w}, ${max})`
    }
    return `max(${w}, ${min})`
  }

  /** 面板宽度估算值（px），只用于定位时的水平收敛 */
  get estWidth(): number {
    let w = Math.max(this.contentWidth, this.minPanelWidth)
    if (!isBlank(this.maxWidth) && this.maxWidth !== '100%') {
      const max = this.px(this.maxWidth, w)
      if (max > 0) w = Math.min(w, max)
    }
    return Math.max(w, 100)
  }

  get collapseValue() {
    this.__r;
    const labels: string[] = isArray(this.selectLabel)
      ? this.selectLabel
      : (isBlank(this.selectLabel) ? [] : [toString(this.selectLabel)])
    if (this.collapseItems > 0) {
      this.__plusCount = size(labels) - this.collapseItems
      return slice(labels, 0, this.collapseItems)
    }
    return labels
  }

  /** 选项行高（数值 px）：自定义两行项更高，虚拟化必须与 CSS 保持一致 */
  get optionRowHeight(): number {
    return (this.slotHooks?.option ? 2.75 : 2) * rootFontSize()
  }

  get groupRowHeight(): number {
    return Math.round(rootFontSize() * 1.75)
  }

  /** 面板数据源：data 优先，否则用默认插槽里的 option / optgroup */
  get sourceRows(): PickerRow[] {
    if (!isEmpty(this.data)) return toPickerRows(this.data as any)
    return this.slotRows
  }

  /** 当前渲染窗口内的行，模板友好形态（避免在模板里做联合类型判别） */
  get panelRows(): any[] {
    return this.panel.window.map(row => row.type === 'group'
      ? { key: row.key, group: row.label, gid: this.panel.groupId(row.key), id: '', index: -1, option: null }
      : {
        key: row.key,
        group: '',
        gid: '',
        id: this.panel.optionId(row.index as number),
        index: row.index as number,
        option: row.option,
      })
  }

  /**
   * 覆盖 AppearanceElem 的尺寸同步：minWidth / maxWidth / maxHeight 在本组件里是
   * **面板尺寸**，只能作用于弹出列表，不能写到宿主样式上——否则会把选择框本身撑宽/限高，
   * 面板看起来就像“和选择框对齐”了。选择框尺寸请直接在 ce-select 上设置样式。
   */
  __watchWidth(nv: any, _ov: any, sourceName: string) {
    if (sourceName === 'minWidth' || sourceName === 'maxWidth' || sourceName === 'maxHeight') return
    this.style.setProperty(kebabCase(sourceName), isNumeric(nv) ? `${nv}px` : nv)
  }

  //////////////////////////////////// lifecycles
  connectedCallback(): void {
    super.connectedCallback()
    // setup() 只执行一次，mounted 不会在重连时重跑；whenDefined 回调若在断开期间返回，
    // 需要在重新连接时补一次 slotHooks 绑定（已安装时 __installInputSlot 幂等）
    this.__bindInputSlot()
  }
  mounted(): void {
    this.shadowRoot?.addEventListener("click", this.__onChipClose)
    setTimeout(() => {
      this.calcInitValue()
    }, 0);
    this.syncRows()
    this.__bindInputSlot()
  }

  /**
   * 把多选芯片的默认渲染钩子挂到内部 ce-input-tag 上。
   * dialog / overlay 等批量搬移场景下，shadow 里的 ce-input-tag 可能在本组件 mounted
   * 时尚未升级；定义已注册时 customElements.upgrade() 会同步补齐，定义尚未注册时
   * 等待 whenDefined，避免微任务重试在异步加载完成前耗尽。
   */
  private __bindInputSlot(): void {
    const input = this.input as InputTag | null
    if (!input) return
    if (!input.slotHooks) customElements.upgrade?.(input)
    if (input.slotHooks) {
      this.__installInputSlot(input)
      return
    }
    const tagName = input.localName || 'ce-input-tag'
    const whenDefined = customElements.whenDefined
    if (typeof whenDefined !== 'function') return
    whenDefined.call(customElements, tagName).then(() => {
      if (!this.isConnected) return
      const current = this.input as InputTag | null
      if (!current) return
      if (!current.slotHooks) customElements.upgrade?.(current)
      if (current.slotHooks) this.__installInputSlot(current)
    })
  }

  private __installInputSlot(input: InputTag): void {
    if (!input.slotHooks || input.slotHooks['default']) return
    input.slotHooks['default'] = (v: string, _i: number, onClose: () => void) => {
      if (this.multiple) {
        // 多选：以 <ce-tag> 芯片形式呈现选中项（保留 tag 样式）。
        return h`<ce-tag style="--ce-tag-h:1.5em" ?closable="${this.tags}" @close="${onClose}">${v}</ce-tag>`
      }
      return h`${v}`
    }
    input.forceUpdate?.()
  }

  disconnectedCallback(): void {
    this.shadowRoot?.removeEventListener("click", this.__onChipClose)
    this.deactivatePanelLayer();
    super.disconnectedCallback();
    this.unbindPanel();
  }

  slotChange(slot: HTMLSlotElement, name: string): void {
    this.buildSlotRows(slot)
    this.calcInitValue()
  }

  /** 把默认插槽里的 option / optgroup 解析成行；optgroup 变成组头 + 组内选项 */
  buildSlotRows(slot: HTMLSlotElement): void {
    const els = slot?.assignedElements?.({ flatten: true }) ?? this.slots.default ?? []
    const rows: PickerRow[] = []
    each(els, (el: Element) => {
      if (!el) return
      if (el.tagName === 'OPTGROUP') {
        const label = el.getAttribute('label') ?? ''
        const options = Array.from(el.querySelectorAll('option'))
        if (!options.length) return
        rows.push({ type: 'group', label, key: `g-${label}` })
        options.forEach((op, i) => rows.push({
          type: 'option',
          option: { value: op.getAttribute('value') ?? op.textContent ?? '', label: op.textContent ?? '', disabled: op.disabled },
          key: `o-${label}-${i}`,
        }))
      } else if (el.tagName === 'OPTION') {
        const op = el as HTMLOptionElement
        rows.push({
          type: 'option',
          option: { value: op.getAttribute('value') ?? op.textContent ?? '', label: op.textContent ?? '', disabled: op.disabled },
          key: `o-${rows.length}`,
        })
      }
    })
    this.slotRows = rows
    this.syncRows()
  }

  calcInitValue() {
    if (this.value === undefined || this.value === null) {
      this.selectLabel = ''
      return
    }
    const labels = this.labelsOf(this.multiple
      ? (isArray(this.value) ? this.value : [this.value])
      : [this.value])
    if (this.multiple) {
      this.selectLabel = labels
      return
    }
    const first = labels[0]
    if (first != null) this.selectLabel = first
  }

  /** value → label：按行模型查，data 与插槽两种来源共用一套 */
  labelsOf(values: any[]): string[] {
    const rows = this.sourceRows
    const out: string[] = []
    each(values, (v: any) => {
      const hit: any = find(rows, (row: any) => row.type === 'option' && toString(row.option.value) === toString(v))
      if (hit) out.push(hit.option.label)
    })
    return out
  }

  // 自定义 tag 钩子是使用者经 slot() 传入的**编译子模板**（DOM 结构挂在「写回调那个类」的
  // __ce_static__.subViews 上），只能在 JS 里用 getSubViewNodes 取、不能在模板里直接调用；
  // 取回的节点需要序列化成字符串才能经 html() 指令插进模板，故走 customTagHTML()。
  /**
   * combobox 语义要落到**最内层原生 input**（ce-select → ce-input-tag → ce-input → input）：
   * 自定义元素宿主上的 aria-* 读屏不会当成输入框属性。这里只负责产出，
   * 由 bind 逐层透传，各层的 prop 声明统一在 base/AriaElem.ts。
   *
   * 类型只能是 any：本 getter 会被编译器内联进模板插值，prelude 里任何
   * 类型标识符都会撞 D3 自由标识符检查（同 Menu.ts 的 aria 对象）。
   */
  get __comboboxAria(): any {
    return {
      role: 'combobox',
      'aria-haspopup': 'listbox',
      'aria-expanded': String(this.opened),
      'aria-controls': this.opened ? this.panel.panelId : null,
      'aria-activedescendant': this.opened ? this.panel.activeId : null,
      'aria-label': this.label || null,
      'aria-disabled': String(!!this.disabled),
      'aria-required': String(!!this.required),
      'aria-invalid': String(!!this.error),
      'aria-autocomplete': this.filterable ? 'list' : null,
    }
  }

  render(): Template {
    // 分支用结构指令表达，render() 只返回一个主视图 h`` 模板
    return h`${ifElse(
      this.plaintext,
      () => h`${this.value}`,
      () => h`
      <div
        class="ce-form-select"
        ${classes({
      "is-disabled": this.disabled
    })}
        @keydown="${this.onKeydown}"
      >
        <ce-input-tag
          inside
          readonly
          align="${this.align}"
          ?active="${this.opened}"
          style="user-select: none; --ce-disabled-opacity: 1;"
          ?hide-input="${!this.multiple}"
          ?clearable="${this.clearable}"
          ?disabled="${this.disabled || this.loading}"
          .max-collapse-tags="${this.collapseItems}"
          .value="${isBlank(this.selectLabel) ? [] : isArray(this.selectLabel) ? this.selectLabel : [this.selectLabel]}"
          .required="${this.required}"
          .error="${this.error}"
          .error-message="${this.errorMessage}"
          .hint="${this.hint}"
          .hide-hint="${this.hideHint}"
          ${bind({
      ...this.__comboboxAria,
      appearance: this.appearance,
      color: this.color,
      size: this.size,
      round: this.round,
      loading: this.loading,
      label: this.label
    })}
          @mousedown="${this.onMouseDown}"
          @clear="${this.onClear}"
          @close="${this.onTagClose}"
        >
          ${slot((v, i, onClose) => h`${ifElse(
            !!this.slotHooks.tag && this.tags,
            () => h`${html(this.customTagHTML(v, i))}`,
            () => h`${ifElse(
              !!this.tags,
              () => h`<ce-tag style="--ce-tag-h:1.5em" closable @close="${onClose}">${v}</ce-tag>`,
              () => h`${v}`
            )}`
          )}`)}
          <slot name="append" slot="append"></slot>
          ${ifElse(this.loading, () => h`
            <ce-progress-circular
              slot="append"
              class="ce-form-select-caret"
              r="9"
              width="3"
              indeterminate="true"
              @mousedown.stop
            >
            </ce-progress-circular>
          `, () => h`
            <ce-icon
              size="${this.size}"
              class="ce-form-select-caret"
              slot="append"
              .svg="${ChevronDown}"
              @mousedown.stop="${this.onClickIcon}"
              ${show(this.showAppendIcon(this.value))}
            >
            </ce-icon>
          `)}
        </ce-input-tag>
        ${ifTrue(this.opened, () => h`
          <div
            class="ce-picker-panel ce-select-panel"
            part="panel"
            role="listbox"
            id="${this.panel.panelId}"
            aria-multiselectable="${this.multiple ? 'true' : 'false'}"
            style="${this.popupStyle}"
          >
            ${ifTrue(this.filterable, () => h`
              <div class="ce-select-panel__filter">
                <ce-input
                  inside
                  clearable
                  @mousedown.stop
                  @input="${this.onFilterInput}"
                  @clear="${this.onFilterClear}"
                ></ce-input>
              </div>
            `)}
            ${ifTrue(this.panel.rows.length < 1, () => h`
              <div class="ce-picker-panel__hint">无可选项</div>
            `)}
            ${ifTrue(this.panel.rows.length > 0, () => h`
              <div class="ce-picker-panel__viewport" @scroll="${this.onPanelScroll}">
                <div class="ce-picker-panel__spacer" style="height: ${this.panel.contentHeight}px">
                  <div class="ce-picker-panel__window" style="top:${this.panel.padTop}px">
                    ${forEach(this.panelRows, (r: any) => r.key, (r: any) => h`
                      ${ifElse(!!r.group, () => h`
                        <div class="ce-picker-group" role="group" aria-labelledby="${r.gid}">
                          <span class="ce-picker-group__label" id="${r.gid}">${r.group}</span>
                        </div>
                      `, () => h`
                        <div
                          class="ce-picker-option"
                          part="option"
                          id="${r.id}"
                          role="option"
                          aria-selected="${this.isSelected(r.option.value) ? 'true' : 'false'}"
                          aria-disabled="${r.option.disabled ? 'true' : 'false'}"
                          ${classes({
        'is-active': r.index === this.panel.activeIndex,
        'is-selected': this.isSelected(r.option.value),
        'is-disabled': !!r.option.disabled,
      })}
                          @mouseenter="${() => this.onHover(r.index)}"
                          @mousedown.prevent
                          @click="${(e: MouseEvent) => this.onPick(r.option, e)}"
                        >
                          ${ifElse(!!this.slotHooks.option, () => h`
                            <span class="ce-picker-option__label">${html(this.customOptionHTML(r.option))}</span>
                          `, () => h`
                            <span class="ce-picker-option__label">${r.option.label}</span>
                          `)}
                          <ce-icon
                            class="ce-picker-option__check"
                            size="sm"
                            .svg="${Check}"
                            ${show(this.isSelected(r.option.value))}
                          ></ce-icon>
                        </div>
                      `)}
                    `)}
                  </div>
                </div>
              </div>
            `)}
          </div>
        `)}
        <slot style="display:none"></slot>
      </div>
    `)}`;
  }

  /** 同理：使用者传入的自定义下拉项钩子 */
  customOptionHTML(data: any): string {
    const fn = this.slotHooks.option
    if (!fn) return ""
    return nodesToHTML(this.getSubViewNodes(fn, this.optionView(data)))
  }

  /**
   * 把归一化后的选项还原成「原始项 + 标准字段」。
   * `data` 里的 avatar、dept 等业务字段被 toPickerRows 剥掉了，插槽里只能拿 value/label
   * 的话就得让使用者自己再按 value 反查一遍，很别扭；这里补回原始项。
   */
  optionView(option: PickerOption): Record<string, any> {
    if (option?.raw) return { ...option.raw, value: option.value, label: option.label, disabled: !!option.disabled }
    return { ...(option ?? {}) }
  }

  /**
   * chip 插槽的数据：按**位置**取对应 value 再找选项，而不是按 label 匹配。
   * 同名同姓时 label 不唯一，按 label 找会把两个人的头像/部门串号。
   *
   * 外面只包一层 `.ce-select-chip`（带 data-index 供定位），× 交给插槽里的
   * ce-tag 自己的 closable —— 由 tag 渲染、常显，close 事件经 ce-input-tag
   * 转发回 onTagClose，不需要组件额外代绘按钮。
   */
  customTagHTML(v: any, index: number): string {
    const fn = this.slotHooks.tag
    if (!fn) return ""
    const values: any[] = isArray(this.value) ? this.value : (isBlank(this.value) ? [] : [this.value])
    const value = index < values.length ? values[index] : v
    const row: any = find(this.sourceRows as any, (r: any) => r.type === 'option' && String(r.option.value) === String(value))
    const data = row?.option ? this.optionView(row.option) : { value, label: v }
    const inner = nodesToHTML(this.getSubViewNodes(fn, data))
    return `<span class="ce-select-chip" data-index="${index}">${inner}</span>`
  }

  /**
   * 插槽里的 × 由 ce-tag 自己的 closable 渲染（常显），但 chip 是字符串序列化注入的，
   * tag 节点上没有任何 close 监听，自定义 close 事件到不了这里 —— 所以在 shadowRoot
   * 上做一次 click 委托：命中 `.ce-tag-close` 后取所在 chip 的 data-index 精确删除。
   * 用位置而不是 label，两位「张启明」也不会删错人。
   */
  private __onChipClose = (event: Event) => {
    const path: any[] = (event as any).composedPath?.() ?? []
    const btn = path.find((n) => n?.nodeType === 1 && (n as Element).classList?.contains("ce-tag-close"))
    if (!btn) return
    event.stopPropagation()
    const chip = path.find((n) => n?.nodeType === 1 && (n as Element).classList?.contains("ce-select-chip")) as HTMLElement | undefined
    const index = Number(chip?.dataset?.index ?? -1)
    if (index >= 0) this.onTagClose({ index })
  }

  //////////////////////////////////// panel
  /** 面板行与虚拟化参数同步；数据、关键字、行高、面板高度变化都要走这里 */
  syncRows(): void {
    const rowHeight = this.optionRowHeight
    this.panel.setVirtual({
      rowHeight,
      groupRowHeight: this.groupRowHeight,
      viewportHeight: this.maxHeightPx,
      overscan: 2,
    })
    this.panel.setRows(filterPickerRows(this.sourceRows, this.filterValue))
    this.forceUpdate()
  }

  /** maxHeight / popHeight 统一成像素，用于面板高度与虚拟化视口 */
  get maxHeightPx(): number {
    if (this.popHeight != null && isNumeric(this.popHeight)) return Number(this.popHeight)
    const raw: any = this.maxHeight
    if (!isBlank(raw) && isNumeric(raw)) return Number(raw)
    const text = toString(raw ?? '')
    const num = parseFloat(text)
    if (isNaN(num)) return 256
    if (text.endsWith('vh')) return Math.round((num / 100) * (window.innerHeight || 768))
    if (text.endsWith('rem')) return Math.round(num * rootFontSize())
    return Math.round(num)
  }

  /** 带单位的长度转 px；解析不出时回落 fallback */
  px(val: any, fallback: number): number {
    if (isBlank(val)) return fallback
    if (isNumeric(val)) return Number(val)
    const text = toString(val)
    const num = parseFloat(text)
    if (isNaN(num)) return fallback
    if (text.endsWith('rem')) return num * rootFontSize()
    if (text.endsWith('vw')) return (num / 100) * (window.innerWidth || 1024)
    return num
  }

  placePanel(): void {
    const anchor = this.input?.getBoundingClientRect()
    if (!anchor) return
    const rect = computePopupRect(anchor, {
      maxHeight: this.maxHeightPx,
      minWidth: 100,
      width: this.estWidth,
    })
    this.popupStyle = [
      'position:fixed',
      `left:${Math.round(rect.left)}px`,
      `top:${Math.round(rect.top)}px`,
      `max-height:${Math.round(rect.maxHeight)}px`,
      `width:${this.panelWidthCss}`,
      `--ce-picker-row-height:${this.optionRowHeight}px`,
      `--ce-picker-group-height:${this.groupRowHeight}px`,
    ].join(';')
  }

  isSelected(value: any): boolean {
    if (this.multiple) {
      const cur = isArray(this.value) ? this.value : (isBlank(this.value) ? [] : [this.value])
      return cur.some((v: any) => toString(v) === toString(value))
    }
    return !isBlank(this.value) && toString(this.value) === toString(value)
  }

  onHover(index: number): void {
    if (index < 0 || index === this.panel.activeIndex) return
    const item = this.panel.items[index]
    if (!item || item.disabled) return
    this.panel.activeIndex = index
    this.forceUpdate()
  }

  onPick(option: PickerOption, event?: MouseEvent): void {
    if (this.disabled || this.loading || this.readonly || option.disabled) return
    if (this.multiple) {
      const cur: any[] = isArray(this.value) ? [...this.value] : (isBlank(this.value) ? [] : [this.value])
      if (event?.shiftKey && this.__pickRange(cur, option)) return
      const hit = cur.findIndex((v: any) => toString(v) === toString(option.value))
      if (hit < 0 && this.limit > 0 && cur.length >= this.limit) return
      this.__rangeAnchor = { value: option.value }
      const next = hit >= 0 ? cur.filter((_, i) => i !== hit) : [...cur, option.value]
      const labels = this.labelsOf(next)
      this.value = next as any
      this.selectLabel = labels
      this.emit('change', { label: labels, value: next })
      this.forceUpdate()
      return
    }
    const ov = this.value
    this.value = option.value
    this.selectLabel = option.label
    if (toString(ov) !== toString(option.value)) {
      this.emit('change', { label: option.label, value: option.value })
    }
    this.closePanel()
  }

  /**
   * 多选 Shift 连选：把「锚点 ↔ 点击项」在当前可见（过滤后）选项中的区间
   * 对齐锚点选中态——锚点已选则区间全选（超 `limit` 时从锚点向点击项填至上限），
   * 锚点未选则取消区间内已选项；跳过分组（不在 items 中）与禁用项。
   * 返回是否消费了本次点击；锚点已被过滤掉或没有锚点时返回 false，由调用方按普通点击处理。
   */
  private __pickRange(cur: any[], option: PickerOption): boolean {
    const anchor = this.__rangeAnchor
    if (!anchor) return false
    const items = this.panel.items
    const to = items.findIndex((it: PickerOption) => toString(it.value) === toString(option.value))
    const from = items.findIndex((it: PickerOption) => toString(it.value) === toString(anchor.value))
    if (to < 0 || from < 0) return false
    const step = to >= from ? 1 : -1
    const next = [...cur]
    if (this.isSelected(anchor.value)) {
      for (let i = from + step; step > 0 ? i <= to : i >= to; i += step) {
        const it = items[i]
        if (!it || it.disabled) continue
        if (next.some((v: any) => toString(v) === toString(it.value))) continue
        if (this.limit > 0 && next.length >= this.limit) break
        next.push(it.value)
      }
    } else {
      const range = new Set<string>()
      for (let i = from + step; step > 0 ? i <= to : i >= to; i += step) {
        const it = items[i]
        if (it && !it.disabled) range.add(toString(it.value))
      }
      for (let i = next.length - 1; i >= 0; i--) {
        if (range.has(toString(next[i]))) next.splice(i, 1)
      }
    }
    const unchanged = next.length === cur.length && next.every((v: any, i: number) => v === cur[i])
    if (!unchanged) {
      const labels = this.labelsOf(next)
      this.value = next as any
      this.selectLabel = labels
      this.emit('change', { label: labels, value: next })
    }
    this.forceUpdate()
    return true
  }

  onPanelScroll(e: Event): void {
    const el = e.target as HTMLElement
    this.panel.onScroll(el?.scrollTop ?? 0)
  }

  onKeydown(e: KeyboardEvent): void {
    if (this.disabled || this.loading) return
    if (!this.opened) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault()
        this.openPanel()
      }
      return
    }
    const handled = this.panel.handleKey(e, {
      onSelect: (item) => this.onPick(item),
      onClose: () => this.closePanel(),
    })
    if (handled) {
      this.forceUpdate()
      this.nextTick(() => this.panel.syncScroll(this.viewportEl))
    }
  }

  onFilterInput(e: Event): void {
    const el = e.target as HTMLInputElement
    this.filterValue = el?.value ?? ''
  }

  onFilterClear(): void {
    this.filterValue = ''
  }

  openPanel(): void {
    if (this.disabled || this.loading || this.opened) return
    this.__rangeAnchor = null
    this.syncRows()
    this.focusInitialRow()
    this.placePanel()
    this.opened = true
    this.nextTick(() => this.activatePanelLayer())
    document.addEventListener('pointerdown', this.onDocPointerDown, true)
    if (this.follow) {
      window.addEventListener('scroll', this.onViewportChange, true)
      window.addEventListener('resize', this.onViewportChange)
    }
  }

  /**
   * 打开时把高亮落到当前选中项（多选取第一个），与 ce-combobox 一致；
   * 未选中或该项禁用时退到首个可选项，避免高亮停在禁用项上。
   */
  focusInitialRow(): void {
    const items = this.panel.items
    if (!items.length) return
    const raw = this.multiple ? (isArray(this.value) ? this.value : [this.value]) : [this.value]
    const wanted = raw.filter((v: any) => !isBlank(v))
    let idx = items.findIndex((it: any) => wanted.some((v: any) => toString(v) === toString(it.value)))
    if (idx < 0 || items[idx].disabled) idx = items.findIndex((it: any) => !it.disabled)
    this.panel.activeIndex = idx >= 0 ? idx : 0
  }

  /**
   * 面板留在宿主 shadow 树里保证 ARIA 同树，但祖先的 z-index 层叠上下文仍会盖住它。
   * 用 Popover API 把它提升为 top-layer：DOM 位置不变，交互/更新点不变，只改绘制层级。
   * 不支持 Popover 的浏览器沿用原 fixed + z-index 行为。
   */
  private activatePanelLayer(): void {
    if (!this.opened) return
    const el = this.shadowRoot?.querySelector<HTMLElement>('.ce-select-panel')
    if (!el) return
    this.panelLayerEl = el
    activateLayer(el)
  }

  private deactivatePanelLayer(): void {
    const el = this.panelLayerEl ?? this.shadowRoot?.querySelector<HTMLElement>('.ce-select-panel')
    if (el) deactivateLayer(el)
    this.panelLayerEl = null
  }

  closePanel(): void {
    if (!this.opened) return
    this.deactivatePanelLayer()
    this.opened = false
    this.filterValue = ''
    this.unbindPanel()
    this.emit('close')
  }

  unbindPanel(): void {
    document.removeEventListener('pointerdown', this.onDocPointerDown, true)
    window.removeEventListener('scroll', this.onViewportChange, true)
    window.removeEventListener('resize', this.onViewportChange)
  }

  /** 点击面板之外关闭；composedPath 能穿过 shadow 边界 */
  onDocPointerDown = (e: PointerEvent): void => {
    if (e.composedPath().includes(this)) return
    this.closePanel()
  }

  /** 面板 fixed 定位：滚动或窗口变化时锚点会动，需要跟着重算 */
  onViewportChange = (): void => {
    if (!this.opened) return
    this.placePanel()
    this.forceUpdate()
  }

  //////////////////////////////////// control
  onMouseDown(e: Event) {
    // 禁用/加载中态:屏蔽点击展开下拉
    if (this.disabled || this.loading) return;
    // chip 上的 × 只负责删除标签，不要顺带把下拉展开
    const path: any[] = (e as any).composedPath?.() ?? []
    if (path.some((n: any) => n?.nodeType === 1 && (n as Element).classList?.contains("ce-tag-close"))) return
    // 只响应左键：右键（button=2）紧接着会弹浏览器上下文菜单，此时还把下拉打开
    // 会出现"右键菜单和下拉面板同时出现"的错乱；中键同理。触摸/笔事件 button 为 0。
    if ((e as MouseEvent).button !== 0) return;
    if (this.opened) this.closePanel()
    else this.openPanel()
  }

  onClear() {
    const v = this.value;
    this.value = '';
    this.selectLabel = '';
    this.filterValue = ''
    if (toString(v) !== '') {
      this.emit('change', { label: '', value: '' })
    }
    this.closePanel()
  }

  /**
   * 多选+tags 时，点击输入框内 tag 的 × 关闭标签。
   * 同步移除对应的 label 与 value，避免折叠态与面板勾选态不一致。
   *
   * 定位顺序：payload 里的 index → 事件源所在 chip 的兄弟序号 → label 兜底。
   * 之所以不直接用 label：同名同姓的两个人 label 完全一样，按 label 删必然删错人。
   */
  onTagClose(obj: Record<string, any> | string, event?: Event) {
    if (this.disabled || this.loading) return;
    // ce-tag 的 close 会同时被 ce-input-tag 转发一次、再冒泡一次，同 tick 内只处理第一次
    if (this.__tagClosing) return;
    this.__tagClosing = true;
    queueMicrotask(() => { this.__tagClosing = false; });

    const labels: string[] = isArray(this.selectLabel)
      ? [...this.selectLabel]
      : (isBlank(this.selectLabel) ? [] : [toString(this.selectLabel)]);
    const values: any[] = isArray(this.value) ? [...this.value] : (isBlank(this.value) ? [] : [this.value]);

    let idx = -1;
    if (obj && !isString(obj) && typeof (obj as any).index === "number") {
      idx = (obj as any).index as number;
    }
    if (idx < 0 && event) {
      const path: any[] = (event as any).composedPath?.() ?? [];
      const chip = path.find((n) => n?.nodeType === 1 && (n as Element).tagName === "CE-TAG" && (n as Element).hasAttribute("closable"));
      const parent = (chip as Element | undefined)?.parentElement;
      if (parent) {
        const chips = Array.from(parent.children).filter((el) => el.tagName === "CE-TAG" && el.hasAttribute("closable"));
        idx = chips.indexOf(chip as Element);
      }
    }
    if (idx < 0) {
      const closedLabel = isString(obj) ? obj : (obj as any)?.value;
      if (isBlank(closedLabel)) return;
      idx = labels.indexOf(toString(closedLabel));
    }
    if (idx < 0 || idx >= labels.length) return;

    const nextLabels = labels.filter((_, i) => i !== idx)
    const nextValues = values.filter((_, i) => i !== idx)
    this.selectLabel = nextLabels
    if (toString(nextValues) !== toString(this.value)) {
      this.value = nextValues as any;
      this.emit('change', { label: nextLabels, value: nextValues })
    }
  }

  onClickIcon() {
    if (this.disabled || this.loading) return;
    if (!!this.selectLabel && this.clearable) {
      this.onClear()
    } else {
      this.input.focus()
    }
  }

  clear(): void {
    this.onClear()
  }

  setData(data: Array<Record<string, any>> | Record<string, Array<Record<string, any>>>) {
    this.updateProps({ data })
  }
}
