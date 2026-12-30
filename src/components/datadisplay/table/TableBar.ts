import { CompElem, computed, createRef, css, csscope, Csscope, forEach, h, ifTrue, model, prop, query, show, state, styles, tag, Template, watch } from "compelem";
import { every, flatMap, identity, includes, isArray, isBoolean, isEmpty, isObject, join, last, map, parseJSON, range, remove, size, some, startsWith } from "myfx";
import uii from "uiik";
import { CONTROL_SIZE_TOKENS } from "../../../base/Appearance";
import { syncFilterPaneActive } from "../../../base/BarActions";
import { STATS_METRICS_BASE, SortType } from "../../../constants";
import { tooltip } from "../../../directives/tooltip/Tooltip";
import { Check } from "../../../icons/defs/Check";
import { ChevronRight } from "../../../icons/defs/ChevronRight";
import { Close } from "../../../icons/defs/Close";
import { Drag } from "../../../icons/defs/Drag";
import { FillColor } from "../../../icons/defs/FillColor";
import { FilterListLight } from "../../../icons/defs/FilterListLight";
import { Group } from "../../../icons/defs/Group";
import { Nut } from "../../../icons/defs/Nut";
import { PinFill } from "../../../icons/defs/PinFill";
import { Plus } from "../../../icons/defs/Plus";
import { RowHeight } from "../../../icons/defs/RowHeight";
import { RowHeightL } from "../../../icons/defs/RowHeightL";
import { RowHeightM } from "../../../icons/defs/RowHeightM";
import { RowHeightS } from "../../../icons/defs/RowHeightS";
import { Sort } from "../../../icons/defs/Sort";
import { SortDown } from "../../../icons/defs/SortDown";
import { SortUp } from "../../../icons/defs/SortUp";
import { Times } from "../../../icons/defs/Times";
import { Button } from "../../button/Button";
import { Toggle } from "../../form/toggle/Toggle";
import { Overlay } from "../../overlays/overlay/Overlay";
import { ColumnConfigPane } from "./ColumnConfigPane";
import { MAX_GROUP_COUNT, MAX_SORT_COUNT, PRIV_COL_PREF, Table } from "./Table";
import { RowHeightType } from "./types";
enum Control {
  Field = 'field',
  Group = 'group',
  Filter = 'filter',
  Sort = 'sort',
  Fixed = 'fixed',
  RowHeight = 'rowHeight',
}
/**
 * 表格操作条
 * @attrs
 *  target {string} 关联table的选择器字符
 *  reverse {boolean} 是否反向排列，默认false
 *  size {string} 用于控制内部控件的size，尺寸可选 lg/md/sm，默认md
 *  compact {boolean} 仅显示图标，默认会根据宽度自动切换
 *  controls {Array<string>|boolean} 操作条控制按钮，当值为boolean时显示/隐藏所有控制按钮，当值为字符数组时根据数组内容显示控制按钮，可选值field/group/filter/sort/fixed/rowHeight 。默认true
 * @slots
 *  - 查询框、新增按钮等内容
 *  actions 右侧操作按钮末尾的扩展内容
 *  selection 复选记录后显示的操作按钮等内容
 *
 * @author holyhigh2
 */
@tag('ce-table-bar')
export class TableBar extends CompElem {
  //////////////////////////////////// styles
  @csscope(Csscope.GLOBAL)
  static get globalCss() {
    return css`
        /* 工具栏是密度上下文：内部控件未显式给字号时按正文档继承 */
        ce-table-bar {
          font-size: var(--ce-control-font-size, var(--ce-font-md));
        }
        .uii-sortable-active{
          color:red;
        }
      `
  }
  //////////////////////////////////// props
  @prop({ type: String, required: true }) target: string;
  @prop reverse = false
  @prop compact = false
  @prop size = 'md'
  @prop({ type: [Array, Boolean] }) controls: Array<string> | boolean = true

  @watch("size", { immediate: true })
  watchSize(nv: string) {
    const tokens = CONTROL_SIZE_TOKENS[nv as keyof typeof CONTROL_SIZE_TOKENS] || CONTROL_SIZE_TOKENS.md
    this.style.setProperty("--ce-control-font-size", tokens.font)
    this.style.setProperty("--ce-control-height", tokens.height)
  }

  @state fixedPropList: string[] = []
  @state tableFields: Record<string, any>[] = []
  //可分组字段
  @state groupableFields: Record<string, any>[] = []
  //可排序字段
  @state sortableFields: Record<string, any>[] = []
  //可筛选字段
  @state filterableFields: Record<string, any>[] = []
  //可填色字段
  @state colorableFields: Record<string, any>[] = []
  @state hiddenList: string[] = []
  //当前left固定列号
  @state fixedIndex = 0
  //当前行高类型
  @state rowHeightType = 'medium'
  @state sortList: Record<string, any>[] = []
  @state groupList: Array<{ prop: string, condition?: string, name: string }> = []
  /** 分组列在明细行是否展示（默认隐藏，仅分组行显示分组值） */
  @state groupedCellMode: 'hide' | 'repeat' = 'hide'
  @state filterList: Record<string, any>[] = []
  // 可填色字段列表
  @state fillColorList: Record<string, any>[] = []

  @state selectionSize = 0
  // 必须 @state：模板里「已选择 <b>${selectionSize}</b> / ${selectionTotal}」
  // 的第二个插值若绑裸字段，compelem 细粒度绑定只求值一次 ⇒ 复选后
  // selectionTotal 由 0 变 3 也不会重渲染，文本恒显示「1 / 0」。
  @state selectionTotal = 0

  @state liteMode = false
  // 记录面板内容已初始化。只能用整数组赋值更新：数组 mutation 不进更新队列，
  // 用 push 时读取本字段的 ifTrue 分支不会重渲染，面板内容不落地 ⇒ 浮层量不到尺寸，
  // 首次打开停在不可见状态（openBy 后 __revealPending 等不到内容）。
  @state overlayInitedList: string[] = []

  tableRef: Table
  fieldPane = createRef<HTMLElement>()
  fixedPane = createRef<HTMLElement>()
  rowHeightPane = createRef<HTMLElement>()
  rowHeightList = createRef<HTMLElement>()
  sortPane = createRef<HTMLElement>()
  groupPane = createRef<HTMLElement>()
  filterPane = createRef<HTMLElement>()
  currentTable: Table
  @query('.field-panel') fieldPanel: Overlay
  @query('.fixed-panel') fixedPanel: Overlay
  @query('.rowheight-panel') rowHeightPanel: Overlay
  @query('.sort-panel') sortPanel: Overlay
  @query('.sort-field-panel') sortFieldPanel: Overlay
  @query('.filter-panel') filterPanel: Overlay
  @query('.group-panel') groupPanel: Overlay
  @query('.group-field-panel') groupFieldPanel: Overlay
  /////////////////////////////////// computed
  @computed
  get isAllChecked() {
    let hl = this.hiddenList
    return isEmpty(this.tableFields) ? false : every(this.tableFields, f => !hl.includes(f.prop))
  }
  @computed
  get showControls() {
    return isBoolean(this.controls) ? this.controls : !isEmpty(this.controls)
  }
  /**
   * 内置控制按钮（字段/填色/分组/筛选/排序/冻结/行高）在 reverse=false 时被
   * 分配到 ce-toolbar 的默认插槽容器 .ce-toolbar-content。该容器是 flex:1
   * 且没有 justify-content（默认 normal），按钮会紧贴左侧查询/操作按钮，
   * 右侧留出大片空白。margin-left:auto 让这组按钮在容器内靠右。
   * reverse=true 时它们进入 slot="left"（.is-left），不需要该规则。
   *
   * 注意：.ce-toolbar-content 位于 ce-toolbar 的 shadowRoot 且组件未暴露
   * ::part，宿主 document 级 CSS 无法命中，只能在组件内修。
   */
  @computed
  get controlsStyle() {
    return `display:flex;column-gap: var(--ce-spacing-sm);align-items: center;${this.reverse ? '' : 'margin-left:auto;'}`
  }
  @computed
  get showControlField() {
    return isBoolean(this.controls) ? this.controls : includes(this.controls, Control.Field)
  }
  @computed
  get showControlFilter() {
    return isBoolean(this.controls) ? this.controls : includes(this.controls, Control.Filter)
  }
  @computed
  get showControlGroup() {
    return isBoolean(this.controls) ? this.controls : includes(this.controls, Control.Group)
  }
  @computed
  get showControlSort() {
    return isBoolean(this.controls) ? this.controls : includes(this.controls, Control.Sort)
  }
  @computed
  get showControlFixed() {
    return isBoolean(this.controls) ? this.controls : includes(this.controls, Control.Fixed)
  }
  @computed
  get showControlRowHeight() {
    return isBoolean(this.controls) ? this.controls : includes(this.controls, Control.RowHeight)
  }
  @computed
  get showControlFillColor() {
    return isBoolean(this.controls) ? this.controls : includes(this.controls, Control.RowHeight)
  }

  //////////////////////////////////// lifecycles
  constructor(...args: any[]) {
    super(...args)
  }
  beforeMount(): void {
  }
  mounted(): void {
    this.tableRef = (this.wrapperComponent?.renderRoot?.querySelector(this.target) ?? document.querySelector(this.target)) as Table
    if (!this.tableRef) return
    if (typeof (this.tableRef as any)._setTableBar !== "function") {
      const tag = (this.tableRef as any).tagName?.toLowerCase()
      if (tag && customElements.get(tag)) customElements.upgrade(this.tableRef)
    }
    if (typeof (this.tableRef as any)._setTableBar === "function") {
      this.tableRef._setTableBar(this)
      // 表格若在本次接线之前就已就绪（_isReady 已翻真），__onReady 发出的自然
      // 通知已经错过 ⇒ 补发一次就绪回调（与 Table.__onReady 内的调用同源，
      // 未就绪时则等表格自己的迟到回调推过来，这里不抢跑）。
      if ((this.tableRef as any)._isReady) this._onContainerReady()
    } else {
      console.warn("[ce-table-bar] target 命中的元素不是 Table 实例", this.target, (this.tableRef as any).tagName)
    }
  }
  render(): Template {
    return h`
    <ce-toolbar @overflow="${this.onOverflow}">
      <span slot="${this.reverse ? '' : 'left'}" ${show(this.selectionSize < 1)} style="display:flex;column-gap: var(--ce-spacing-sm);align-items: center;">
        <slot></slot>
      </span>
      <span slot="${!this.reverse ? '' : 'left'}" ${show(this.selectionSize < 1 && this.showControls)} style="${this.controlsStyle}">
        <ce-button ${show(this.showControlField)} ${tooltip({ content: '字段', placement: 'top', disabled: !(this.liteMode || this.compact) })} appearance="${!this.isAllChecked ? 'pale' : 'subtle'}" .icon="${Nut}" size="${this.size}" color="${!this.isAllChecked ? 'info' : 'var(--ce-color-text-secondary)'}" @click="${this.openField}">
        ${this.liteMode || this.compact ? '' : '字段'}
        </ce-button>
        <ce-button ${show(this.showControlFillColor && !isEmpty(this.colorableFields))} ${tooltip({ content: '填色', placement: 'top', disabled: !(this.liteMode || this.compact) })} appearance="${this.fillColorList.length > 0 ? 'pale' : 'subtle'}" .icon="${FillColor}" size="${this.size}" color="${this.fillColorList.length > 0 ? 'info' : 'var(--ce-color-text-secondary)'}" @click="${this.openFillColor}">
        ${this.liteMode || this.compact ? '' : '填色'}
        </ce-button>
        <ce-button ${show(this.showControlGroup && !isEmpty(this.groupableFields))} ${tooltip({ content: '分组', placement: 'top', disabled: !(this.liteMode || this.compact) })} appearance="${this.groupList.length > 0 ? 'pale' : 'subtle'}" .icon="${Group}" size="${this.size}" color="${this.groupList.length > 0 ? 'info' : 'var(--ce-color-text-secondary)'}" @click="${this.openGroup}">
        ${this.liteMode || this.compact ? '' : '分组'}
        </ce-button>
        <ce-button ${show(this.showControlFilter && !isEmpty(this.filterableFields))} ${tooltip({ content: '筛选', placement: 'top', disabled: !(this.liteMode || this.compact) })} appearance="${this.filterList.length > 0 ? 'pale' : 'subtle'}" .icon="${FilterListLight}" size="${this.size}" color="${this.filterList.length > 0 ? 'info' : 'var(--ce-color-text-secondary)'}" @click="${this.openFilter}">
        ${this.liteMode || this.compact ? '' : '筛选'}
        </ce-button>
        <ce-button ${show(this.showControlSort && !isEmpty(this.sortableFields))} ${tooltip({ content: '排序', placement: 'top', disabled: !(this.liteMode || this.compact) })} appearance="${this.sortList.length > 0 ? 'pale' : 'subtle'}" .icon="${Sort}" size="${this.size}" color="${this.sortList.length > 0 ? 'info' : 'var(--ce-color-text-secondary)'}"  @click="${this.openSort}">
          <span ${show(this.sortList.length > 0)} style="margin-right: var(--ce-spacing-sm);">${this.sortList.length}</span> ${this.liteMode || this.compact ? '' : '排序'}
        </ce-button>
        <ce-button ${show(this.showControlFixed)} ${tooltip({ content: '冻结', placement: 'top', disabled: !(this.liteMode || this.compact) })} appearance="${this.fixedIndex > 0 ? 'pale' : 'subtle'}" .icon="${PinFill}" size="${this.size}" color="${this.fixedIndex > 0 ? 'info' : 'var(--ce-color-text-secondary)'}" @click="${this.openFixed}">
        ${this.liteMode || this.compact ? '' : '冻结'}
        </ce-button>
        <ce-button ${show(this.showControlRowHeight)} appearance="subtle" size="${this.size}" color="var(--ce-color-text-secondary)" .icon="${RowHeight}" @click="${this.openRowHeight}" ${tooltip({ content: '行高', placement: 'top' })}></ce-button>
        <slot name="actions"></slot>
      </span>

      <span slot="${this.reverse ? '' : 'left'}" ${show(this.selectionSize > 0)} style="display:flex;column-gap: var(--ce-spacing-sm);align-items: center;font-size: var(--ce-font-sm);color: var(--ce-color-text-desc);">
        已选择 <b style="color:initial;">${this.selectionSize}</b> / ${this.selectionTotal} 条数据
      </span>
      ${ifTrue(this.selectionSize > 0, () => h`
      <span slot="${!this.reverse ? '' : 'left'}" style="display:flex;column-gap: var(--ce-spacing-sm);align-items: stretch;${this.reverse ? '' : 'margin-left: auto;'}">
        <slot name="selection"></slot>
        <ce-divider vertical="true"></ce-divider>
        <ce-button appearance="subtle" size="${this.size}" color="var(--ce-color-text-secondary)" .icon="${Times}" @click="${this.unselect}"></ce-button>
      </span>
      `)}
    </ce-toolbar>
    <!-- 字段控制面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="field-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('field-panel'), () => h`
      <ce-card class="config-card" style="min-width: calc(var(--ce-space-16) * 3.5);max-width: calc(var(--ce-space-16) * 4.5);padding: var(--ce-spacing-sm);height: calc(var(--ce-space-16) * 4.5);overflow: hidden;resize: both;max-height: 50vh;" ref="${this.fieldPane}" >
        <header style="display: flex;justify-content: space-between;align-items: center;margin-bottom: var(--ce-spacing-sm);padding-inline: var(--ce-spacing-xs);">
          <div class="ce-table-panel-title">字段设置</div>
          <ce-toggle size="sm" style="color: var(--ce-color-primary);--ce-toggle-track-font-size:var(--ce-font-md)" active-text="隐藏全部" inactive-text="显示全部" .value="${this.isAllChecked}" @change="${this.toggleAllField}"></ce-toggle>
        </header>
        <div style="overflow:hidden;flex:1;">
          <ce-scroller style="display: block;height: 100%" show-track="false">
            <ce-list gap=".2rem" style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs);">
              ${forEach(this.tableFields, f => f.prop, f => h`
              <ce-list-item ripple="false" appearance="pale" style="padding-inline: 0" ?unmovable="${!f.movable}">
                <ce-icon .svg="${Drag}" color="Gainsboro" size="xs" ${styles(['cursor:move;padding-right:var(--ce-spacing-md);', { visibility: f.movable ? 'visible' : 'hidden' }])}></ce-icon>
                <span style="overflow: hidden;text-overflow: ellipsis;">${f.name}</span>
                <ce-toggle slot="append" ${show(f.hidable)} ?disabled="${!f.hidable}" .value="${!this.hiddenList.includes(f.prop)}" prop="${f.prop}" size="sm" style="color: var(--ce-color-primary)" @change="${this.toggleField}"></ce-toggle>
              </ce-list-item>
              `)}
            </ce-list>
          </ce-scroller>
        </div>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <!-- 分组面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="group-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('group-panel'), () => h`
      <ce-card class="config-card" style="min-width: calc(var(--ce-space-16) * 3.5);max-width: calc(var(--ce-space-16) * 4);padding: var(--ce-spacing-sm);" ref="${this.groupPane}" >
        <ce-list nav gap=".2rem" style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs)" >
          <ce-list-header density="compact">
            <span>分组设置</span>
            <ce-button appearance="text" color="red" size="sm" style="padding: 0;float: right;" ripple="false" @click="${this.cancelGroup}">取消</ce-button>
          </ce-list-header>
          ${forEach(this.groupList, s => s.prop, (s) => h`
            <ce-list-item ripple="false" style="padding-inline: var(--ce-spacing-md)">
              <span style="text-overflow: ellipsis;overflow: hidden;line-height: 1.5;">${this.groupList.indexOf(s) + 1}.&nbsp; ${s.name}</span>
              <ce-button slot="append" prop="${s.prop}" appearance="subtle" size="sm" @click="${this.delGroup}" .icon="${Close}"></ce-button>
            </ce-list-item>
          `)}
        </ce-list>
        <ce-toggle slot="actions" title="明细行显示分组列" size="sm" active-value="repeat" inactive-value="hide" .value="${this.groupedCellMode}" style="margin-right:auto;margin-top:var(--ce-spacing-sm);color:var(--ce-color-primary)" ${show(this.groupList.length > 0)} @change="${this.toggleGroupedCellMode}"></ce-toggle>
        <ce-button slot="actions" appearance="pale" color="gray" ${show(this.groupList.length < MAX_GROUP_COUNT)} size="sm" style="margin-top: var(--ce-spacing-sm);" .icon="${Plus}" @click="${this.openGroupFieldPanel}">字段</ce-button>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="group-field-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('group-field-panel'), () => h`
      <ce-card class="config-card" style="min-width: calc(var(--ce-space-16) * 3.5);max-width: calc(var(--ce-space-16) * 4);padding: var(--ce-spacing-sm);" >
        <div style="height: calc(var(--ce-space-16) * 3.25);overflow:hidden">
          <ce-scroller style="display: block;height: 100%" show-track="false">
            <ce-list gap=".2rem" selectable multiple .select="${map(this.groupList, (x: any) => x.prop)}" style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs);" @select="${this.addGroupField}">
              ${forEach(this.groupableFields, f => f.value, f => h`
              <ce-list-item ripple="false" ?active="${this.groupList.some(x => x.prop == f.value)}" hoverable appearance="pale" value="${f.value}">
                <span style="text-overflow: ellipsis;overflow: hidden;line-height: 1.5;">${f.label} </span>
                <ce-icon slot="append" ${show(this.groupList.some(x => x.prop == f.value))} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
              </ce-list-item>
              `)}
            </ce-list>
          </ce-scroller>
        </div>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <!-- 排序面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="sort-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('sort-panel'), () => h`
      <ce-card class="config-card" style="padding: var(--ce-spacing-sm);resize: both;max-height: 50vh;min-width: calc(var(--ce-space-16) * 3.5);max-width: calc(var(--ce-space-16) * 4);" ref="${this.sortPane}" >
        <ce-list gap=".2rem" style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs)">
          <ce-list-header density="compact">
            排序设置
            <ce-button appearance="text" color="red" size="sm" style="padding: 0;float: right;" ripple="false" @click="${this.cancelSort}">取消</ce-button>
          </ce-list-header>
          ${forEach(this.sortList, (s, i) => i, (s) => h`
            <ce-list-item ripple="false" style="padding-inline: var(--ce-spacing-md)">
              <div style="display:flex;width: 100%;justify-content: space-between;">
                <span style="text-overflow: ellipsis;overflow: hidden;line-height: 1.5;">
                  ${this.sortList.indexOf(s) + 1}.&nbsp;${s.name} &nbsp;&nbsp;
                </span>
                <ce-toggle .value="${s.sort}" data-prop="${s.prop}" active-value="asc" inactive-value="desc" size="sm" style="color: var(--ce-color-primary);width: var(--ce-space-16);" @change="${this.toggleSortType}">
                  <ce-icon slot="active" .svg="${SortUp}" size="lg" style="color: #fff;"></ce-icon>
                  <ce-icon slot="inactive" .svg="${SortDown}" size="lg" style="color: var(--ce-color-text-desc);"></ce-icon>
                </ce-toggle>
              </div>
              <ce-button slot="append" prop="${s.prop}" appearance="subtle" size="sm" @click="${this.delSort}" .icon="${Close}"></ce-button>
            </ce-list-item>
          `)}
        </ce-list>
        <ce-button slot="actions" appearance="pale" color="gray" ${show(this.sortList.length < MAX_SORT_COUNT)} size="sm" style="margin-top: var(--ce-spacing-sm);" .icon="${Plus}" @click="${this.openSortFieldPanel}">字段</ce-button>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="sort-field-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('sort-field-panel'), () => h`
      <ce-card class="config-card" style="min-width: calc(var(--ce-space-16) * 3.5);padding: var(--ce-spacing-sm);" >
        <div style="height: calc(var(--ce-space-16) * 3.25);overflow:hidden">
          <ce-scroller style="display: block;height: 100%" show-track="false">
            <ce-list gap=".2rem" selectable multiple .select="${map(this.sortList, (x: any) => x.prop)}" style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs);" @select="${this.addSortField}">
              ${forEach(this.sortableFields, f => f.value, f => h`
              <ce-list-item ripple="false" ?active="${this.sortList.some(x => x.prop == f.value)}" hoverable appearance="pale" value="${f.value}">
                <span style="text-overflow: ellipsis;overflow: hidden;">${f.label}</span>
                <ce-icon slot="append" ${show(this.sortList.some(x => x.prop == f.value))} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
              </ce-list-item>
              `)}
            </ce-list>
          </ce-scroller>
        </div>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <!-- 筛选面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="filter-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('filter-panel'), () => h`
      <ce-card class="config-card" style="overflow: hidden;height: calc(var(--ce-space-16) * 4.5);resize: both;max-height: 50vh;min-width: calc(var(--ce-space-16) * 3.5);padding: var(--ce-spacing-sm);" ref="${this.filterPane}" >
        <header style="display: flex;justify-content: space-between;align-items: center;margin-bottom: var(--ce-spacing-sm);padding-inline: calc(var(--ce-spacing-xs) + var(--ce-spacing-md));">
          <div class="ce-table-panel-title">筛选设置</div>
          <ce-button appearance="text" color="red" size="sm" style="padding: 0;float: right;" ripple="false" @click="${this.cancelFilter}">取消</ce-button>
        </header>
        <div style="overflow:hidden;flex:1;">
        <ce-scroller style="display: block;height: 100%" show-track="false">
          <ce-list selectable gap=".2rem" style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs)" @select="${this.openFilterPane}">
            ${forEach(this.filterableFields, (s, i) => i, (s, i) => h`
              <ce-list-item ripple="false" value="${s.value}" data-type="${s.dataType}" hoverable style="padding-inline: var(--ce-spacing-md)">
                <span style="overflow: hidden;text-overflow: ellipsis;">${s.label}</span> &nbsp;&nbsp; <span style="pointer-events:none;font-size:var(--ce-font-sm);color: var(--ce-color-text-desc);overflow: hidden;text-overflow: ellipsis;">${this.filterList.find(x => x.prop == s.value)?.search}</span>
                <ce-icon slot="append" .svg="${ChevronRight}" style="color: var(--ce-color-text);"></ce-icon>
              </ce-list-item>
            `)}
          </ce-list>
        </ce-scroller>
        </div>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <!-- 冻结面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="fixed-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('fixed-panel'), () => h`
      <ce-card class="config-card" style="overflow: hidden;height: calc(var(--ce-space-16) * 4.5);resize: both;min-width: calc(var(--ce-space-16) * 3.5);max-height: 50vh;padding: var(--ce-spacing-sm);" ref="${this.fixedPane}" >
        <ce-scroller style="display: block;height: 100%" show-track="false">
          <ce-list nav gap=".2rem" selectable style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs)" @select="${this.onFixed}">
            <ce-list-header density="compact">
              <span>左侧列</span>
              <ce-button appearance="text" color="red" size="sm" style="padding: 0;float: right;" ripple="false" @click="${this.cancelFixed}">取消</ce-button>
            </ce-list-header>
            ${forEach(this.fixedPropList, identity, (prop) => {
      const pos = this.fixedPropList.indexOf(prop) + 1
      return h`
            <ce-list-item value="${prop}" appearance="pale" hoverable ?active="${this.fixedIndex === pos}" style="padding-inline: var(--ce-spacing-md)">
              第${pos}列
              <ce-icon slot="append" ${show(this.fixedIndex === pos)} .svg="${Check}" size="md" ttt="1" style="color: var(--ce-color-primary)"></ce-icon>
            </ce-list-item>
            `
    })}
          </ce-list>
        </ce-scroller>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <!-- 行高面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="rowheight-panel">
      <div>
      ${ifTrue(this.overlayInitedList.includes('rowheight-panel'), () => h`
      <ce-card class="config-card" style="min-width: calc(var(--ce-space-16) * 3.5);padding: var(--ce-spacing-sm);" ref="${this.rowHeightPane}" >
        <ce-list ref="${this.rowHeightList}" nav gap=".2rem" selectable style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs)" @select="${this.onRowHeight}" ${model(this.rowHeightType, 'select')}>
          <ce-list-header density="compact">设置行高</ce-list-header>
          <ce-list-item value="compact" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${RowHeightS}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>紧凑
            <ce-icon slot="append" ${show(this.rowHeightType === RowHeightType.Compact)} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
          </ce-list-item>
          <ce-list-item value="medium" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${RowHeightM}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>中等
            <ce-icon slot="append" ${show(this.rowHeightType === RowHeightType.Medium)} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
          </ce-list-item>
          <ce-list-item value="loose" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${RowHeightL}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>宽松
            <ce-icon slot="append" ${show(this.rowHeightType === RowHeightType.Loose)} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
          </ce-list-item>
        </ce-list>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    `
  }
  onOverflow(obj: Record<string, any>) {
    let { overflow } = obj
    this.liteMode = overflow
  }
  unselect() {
    this.tableRef.toggleRowSelectionAll(false)
  }
  toggleField(obj: Record<string, any>) {
    let t = obj.target as Toggle
    if (t.disabled) return

    let prop = t.getAttribute('prop')!
    this.tableRef.toggleColumnHide(prop)

  }
  toggleAllField() {
    if (this.isAllChecked) {
      this.hiddenList = map(this.tableFields, f => f.prop)

      let propAry = flatMap<any, string>(this.tableFields, f => {
        if (f.hidable) return f.prop
        return []
      })
      this.tableRef.hideColumns(propAry)
    } else {
      this.hiddenList = []
      this.tableRef.hideColumns([])
    }
  }
  onRowHeight(obj: Record<string, any>) {
    let { item } = obj
    this.rowHeightType = item.value
    this.tableRef._setRowHeightType(item.value)
    this.rowHeightPanel.close()
  }
  onFixed(obj: Record<string, any>) {
    let { item } = obj
    this.fixedPanel.close()
    let lastCol = last(this.tableRef.fixedLeftColumns)
    if (lastCol && lastCol.prop === item.value) {
      this.tableRef._fixColumn(item.value, true)
      this.fixedIndex = 0
    } else {
      this.tableRef._fixColumn(item.value)
    }
  }
  cancelFixed() {
    this.fixedPanel.close()
    this.tableRef._fixColumn('', true)
    this.fixedIndex = 0
  }
  bindFieldDrag() {
    const that = this
    const list = this.fieldPane.current?.querySelector('ce-list') as HTMLElement
    // 面板内容未就绪时列表不存在，直接跳过：newSortable(undefined) 会抛错并中断首开
    if (!list) return
    uii.newSortable(list, {
      filter: '[unmovable]',
      spill: 'revert',
      handle: 'ce-list-item ce-icon',
      onEnd({ item, from, to }, e) {
        const prevProp = item.previousElementSibling?.getAttribute('key')!
        const colProp = item.getAttribute('key')!
        that.tableRef.moveColumnTo(colProp, prevProp)
      }
    })
  }
  openField(obj: Record<string, any>) {
    Overlay.closeAll()
    if (!this.overlayInitedList.includes('field-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'field-panel']

      this.nextTick(() => {
        this.bindFieldDrag()
        this.fieldPanel.openBy(obj.target as Button)
      })
      return
    }

    this.fieldPanel.openBy(obj.target as Button)
  }
  openFixed(obj: Record<string, any>) {
    Overlay.closeAll()
    let x = Math.ceil(this.tableRef.allColumns.length / 2)
    if (x > 10) {
      x = 10
    }
    this.fixedPropList = map(range(x), i => this.tableRef.allColumns[i].prop)
    this.fixedIndex = this.tableRef.fixedLeftColumns.length

    if (!this.overlayInitedList.includes('fixed-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'fixed-panel']

      this.nextTick(() => {
        this.fixedPanel.openBy(obj.target as Button)
      })
      return
    }
    this.fixedPanel.openBy(obj.target as Button)
  }
  openRowHeight(obj: Record<string, any>) {
    Overlay.closeAll()
    if (!this.overlayInitedList.includes('rowheight-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'rowheight-panel']

      this.nextTick(() => {
        this.rowHeightPanel.openBy(obj.target as Button)
        this._syncRowHeightSelect()
      })
      return
    }
    this.rowHeightPanel.openBy(obj.target as Button)
    this._syncRowHeightSelect()
  }
  /** 列表在面板首次挂载时传不到受控 select，打开后按当前档位回填选中项 */
  _syncRowHeightSelect() {
    this.nextTick(() => {
      (this.rowHeightList.current as any)?.updateProps({ select: this.rowHeightType })
    })
  }
  openFillColor(obj: Record<string, any>) {
    Overlay.closeAll()
    this.tableRef.TableConfigPane.open(this.tableRef, undefined as any, undefined as any, ColumnConfigPane.FillColor, obj.target)
  }
  //////////////////////////////////////////////////////////////  筛选相关
  cancelFilter() {
    this.filterPanel.close()
    this.filterList = []
    setTimeout(() => {
      this.tableRef._clearFilter()
    }, 50)
  }
  openFilter(obj: Record<string, any>) {
    Overlay.closeAll()
    if (!this.overlayInitedList.includes('filter-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'filter-panel']

      this.nextTick(() => {
        this.filterPanel.openBy(obj.target as Button)
      })
      return
    }
    this.filterPanel.openBy(obj.target as Button)
  }
  openFilterPane(obj: Record<string, any>) {
    let { item } = obj

    let target = item as HTMLElement
    const prop = target.getAttribute('value')!
    // 切换字段时统一刷新字段列表高亮，避免旧字段残留 active
    syncFilterPaneActive(this.filterPane.current, prop)
    this.tableRef._openFilter(prop, target.dataset.type!, target, true)
  }
  //////////////////////////////////////////////////////////////  分组相关
  openGroup(obj: Record<string, any>) {
    Overlay.closeAll()
    this.groupedCellMode = this.tableRef?.groupedCellMode === 'hide' ? 'hide' : 'repeat'
    if (!this.overlayInitedList.includes('group-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'group-panel']

      this.nextTick(() => {
        this.groupPanel.openBy(obj.target as Button)
      })
      return
    }
    this.groupPanel.openBy(obj.target as Button)
  }
  cancelGroup() {
    this.groupPanel.close()
    this.groupList = []
    setTimeout(() => {
      this.tableRef.setGroup(this.groupList)
    }, 50)
  }
  delGroup(obj: Record<string, any>) {
    let prop = (obj.target as HTMLElement).getAttribute('prop')!
    remove(this.groupList, g => g.prop === prop)

    setTimeout(() => {
      this.tableRef.setGroup(this.groupList)
    }, 50)
  }
  addGroupField(obj: Record<string, any>) {
    let { item } = obj
    if (some(this.groupList, x => x.prop === item.value)) return
    this.groupList.push({
      prop: item.value,
      name: this.tableFields.find(f => f.prop === item.value)?.name,
    })

    this.groupFieldPanel.close()
    setTimeout(() => {
      this.tableRef.setGroup(this.groupList)
    }, 50)
  }
  toggleGroupedCellMode(obj: Record<string, any>) {
    const mode: 'repeat' | 'hide' = obj.value === 'repeat' ? 'repeat' : 'hide'
    this.groupedCellMode = mode
    if (this.tableRef) this.tableRef.groupedCellMode = mode
  }
  openGroupFieldPanel(obj: Record<string, any>) {
    if (!this.overlayInitedList.includes('group-field-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'group-field-panel']

      this.nextTick(() => {
        this.groupFieldPanel.openBy(obj.target as Button)
      })
      return
    }
    this.groupFieldPanel.openBy(obj.target as Button)
  }
  //////////////////////////////////////////////////////////////  排序相关
  openSort(obj: Record<string, any>) {
    Overlay.closeAll()
    if (!this.overlayInitedList.includes('sort-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'sort-panel']

      this.nextTick(() => {
        this.sortPanel.openBy(obj.target as Button)
      })
      return
    }
    this.sortPanel.openBy(obj.target as Button)
  }
  delSort(obj: Record<string, any>) {
    let prop = (obj.target as HTMLElement).getAttribute('prop')!
    this.tableRef._setSort(prop, null)
    if (this.sortList.length < 1) {
      this.sortPanel.close()
    }
  }
  cancelSort() {
    this.sortPanel.close()
    this.sortList = []
    setTimeout(() => {
      this.tableRef._clearSort()
    }, 50)
  }
  openSortFieldPanel(obj: Record<string, any>) {
    if (!this.overlayInitedList.includes('sort-field-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'sort-field-panel']

      this.nextTick(() => {
        this.sortFieldPanel.openBy(obj.target as Button)
      })
      return
    }
    this.sortFieldPanel.openBy(obj.target as Button)
  }
  addSortField(obj: Record<string, any>) {
    let { item } = obj
    this.sortFieldPanel.close()
    setTimeout(() => {
      this.tableRef._setSort(item.value, SortType.Asc)
    }, 50)
  }
  toggleSortType(obj: Record<string, any>) {
    let val = obj.value
    let prop = (obj.target as HTMLElement).dataset.prop!
    setTimeout(() => {
      this.tableRef._setSort(prop, val)
    }, 50)
  }

  //////////////////////////////////// table cbk
  _onTableColumnChange() {
    this._onContainerReady()
  }
  _onContainerReady() {
    this.fixedIndex = this.tableRef.fixedLeftColumns.length
    this.groupedCellMode = this.tableRef.groupedCellMode === 'hide' ? 'hide' : 'repeat'
    let colMap = this.tableRef._fieldMap
    let hideList = this.tableRef._hiddenFieldList
    // 字段数组先建局部再一次性赋值：@state 数组的 push 不会进入更新队列，
    // 分组/筛选/排序按钮的 show(...) 绑定会停在初始化时的空数组态而一直隐藏。
    const groupableFields: Record<string, any>[] = []
    const sortableFields: Record<string, any>[] = []
    const filterableFields: Record<string, any>[] = []
    const colorableFields: Record<string, any>[] = []

    this.tableFields = flatMap(this.tableRef.allColumns, col => {
      if (startsWith(col.prop, PRIV_COL_PREF)) {
        return []
      }
      let colEl = colMap.get(col.prop)
      if (colEl?.groupable) {
        if (!groupableFields.some(f => f.value === col.prop))
          groupableFields.push({
            value: col.prop,
            label: colEl?.label
          })
      }
      if (colEl?.sortable) {
        if (!sortableFields.some(f => f.value === col.prop))
          sortableFields.push({
            value: col.prop,
            label: colEl?.label
          })
      }
      if (colEl?.filterable) {
        if (!filterableFields.some(f => f.value === col.prop))
          filterableFields.push({
            value: col.prop,
            label: colEl?.label,
            dataType: colEl.dataType
          })
      }
      if (colEl?.colorable) {
        if (!colorableFields.some(f => f.value === col.prop))
          colorableFields.push({
            value: col.prop,
            label: colEl?.label
          })
      }
      return {
        movable: colEl?.movable ?? false,
        name: colEl?.label,
        prop: col.prop,
        hidden: includes(hideList, col.prop),
        hidable: colEl?.hidable ?? false
      }
    })
    this.groupableFields = groupableFields
    this.sortableFields = sortableFields
    this.filterableFields = filterableFields
    this.colorableFields = colorableFields
  }
  _onColumnHideChange(columns: string[]) {
    this.hiddenList = columns//clone(this.tableRef._hiddenFieldList)
  }
  _onRowHeightChange(type: string) {
    this.rowHeightType = type
  }
  _onFixedChange(left: string) {
    this.fixedIndex = this.tableRef.allColumns.findIndex(c => c.prop === left)
  }
  _onSortChange(orders: { prop: string, sort: string }[]) {
    let tMap = this.tableRef._fieldMap
    this.sortList = map(orders, ({ prop, sort }) => {
      return {
        prop, sort,
        name: tMap.get(prop)?.label
      }
    })
  }
  _onGroupChange(grouped: Record<string, any>) {
    this.groupList = map(grouped, ({ prop, name }) => {
      return {
        prop,
        name
      }
    })
  }
  _onFilterChange(filters: Record<string, any> = {}, fills: Record<string, string> = {}) {
    this.filterList = [
      ...flatMap(filters, (v, k) => {
        if (!v) {
          return []
        }
        let obj = parseJSON<{ min: string, max: string }>(v)
        let str = isArray(obj) ? join(obj) : isObject(obj) ? `${obj.min || ''} ~ ${obj.max || ''}` : (obj == null ? v : String(obj))
        return {
          prop: k,
          name: this.tableFields.find(f => f.prop === k)?.name,
          search: str
        }
      }),
      // 空值条件（已填写/未填写）与值条件互斥，单独以 kind:'fill' 进入摘要，让按钮高亮与字段列表可回显
      ...flatMap(fills, (v, k) => {
        if (!v) {
          return []
        }
        return {
          prop: k,
          name: this.tableFields.find(f => f.prop === k)?.name,
          search: (STATS_METRICS_BASE as any)[v]?.k ?? v,
          kind: 'fill'
        }
      })
    ]
  }
  _onSelectionChange(selection: Record<string, any>) {
    this.selectionSize = size(selection)
    this.selectionTotal = size(this.tableRef.innerData)
  }
  _onFillColorChange(fillColorConditions: Record<string, any>[]) {
    this.fillColorList = fillColorConditions
  }
}