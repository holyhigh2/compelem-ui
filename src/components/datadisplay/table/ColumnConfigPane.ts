import { CompElem, createRef, css, csscope, Csscope, debounced, forEach, h, ifElse, ifTrue, model, query, show, slot, state, tag, Template, watch, when } from "compelem";
import { assign, clone, compact, each, except, filter, find, findIndex, first, flatMap, formatDate, get, groupBy, includes, isArray, isBlank, isEmpty, isEqual, isNaN, isObject, isString, last, map, parseJSON, remove, set, split, union, uuid } from "myfx";
import { ControlBox } from "../../../base/ControlBox";
import { AlignType, DataType, FilterType, Operators, SortType, STATS_METRICS, STATS_METRICS_BASE } from "../../../constants";
import { AlignCenter } from "../../../icons/defs/AlignCenter";
import { AlignCenterBlock } from "../../../icons/defs/AlignCenterBlock";
import { AlignJustify } from "../../../icons/defs/AlignJustify";
import { AlignLeftBlock } from "../../../icons/defs/AlignLeftBlock";
import { AlignRightBlock } from "../../../icons/defs/AlignRightBlock";
import { CaretRight } from "../../../icons/defs/CaretRight";
import { Check } from "../../../icons/defs/Check";
import { Close } from "../../../icons/defs/Close";
import { EyeClosed } from "../../../icons/defs/EyeClosed";
import { FillColor } from "../../../icons/defs/FillColor";
import { Group } from "../../../icons/defs/Group";
import { Pin } from "../../../icons/defs/Pin";
import { Plus } from "../../../icons/defs/Plus";
import { SortDown } from "../../../icons/defs/SortDown";
import { SortUp } from "../../../icons/defs/SortUp";
import { Overlay } from "../../overlays/overlay/Overlay";
import { ListPicker } from "../../picker/listpicker/ListPicker";
import { MAX_SORT_COUNT, SCROLLER_COL_PROP, Table } from "./Table";
import { ColumnProp, FillColorCondition, MetricType, Operation, TableEvents } from "./types";
const FillColorOperatorsMap: Record<string, any> = {}
/**
 * 表格列弹出框
 * @attrs
 *  prop {string} data key
 *  width {number} 列宽，单位px
 *  stats {boolean} 显示统计信息
 * @slots
 *  - 仅支持嵌套列
 *  header 自定义表头显示
 *  cell 自定义单元格显示（仅支持slot指令)
 *
 * @author holyhigh2
 */
@tag('ce-column-config-pane')
export class ColumnConfigPane extends CompElem {

  static Filter = 1
  static Config = 2
  static Stats = 3
  static FillColor = 4

  filterPane = createRef<HTMLElement>()
  configPane = createRef<HTMLElement>()
  statPane = createRef<HTMLElement>()
  statsList = createRef<HTMLElement>()
  fillColorPane = createRef<HTMLElement>()
  filterPaneSelectPanel = createRef<ListPicker>()
  currentTable: Table
  @query('.fill-color-panel') fillColorPanel: Overlay | undefined
  @query('.filter-panel') filterPanel: Overlay | undefined
  @query('.config-panel') configPanel: Overlay | undefined
  @query('.stats-panel') statsPanel: Overlay | undefined
  @query('.col-align-panel') colAlignPanel: Overlay | undefined

  // 记录面板内容已初始化。只能用整数组赋值更新：数组 mutation 不进更新队列，
  // 用 push 时读取本字段的 ifTrue 分支不会重渲染，面板内容不落地 ⇒ 浮层量不到尺寸。
  @state overlayInitedList: string[] = []
  //////////////////////////////////// styles
  @csscope(Csscope.GLOBAL)
  static get globalCss() {
    return css`
        /* 配置面板是密度上下文：内部控件未显式给字号时按正文档继承 */
        ce-column-config-pane {
          font-size: var(--ce-control-font-size, var(--ce-font-md));
        }
        .filter-date,
        .filter-datetime{
          width: calc(var(--ce-space-16) * 6);
          display:block;
        }
        .config-card.col-config-card ce-list-item:not([active]) > ce-icon[slot="append"]{
          display:none;
        }
        .config-card.dt-not-tag-text .dt-not-tag-text,
        .config-card.dt-number .dt-number,
        .config-card.dt-text .dt-text,
        .config-card.dt-tag .dt-tag,
        .config-card.dt-user .dt-user,
        .config-card.dt-date .dt-date,
        .config-card.dt-time .dt-time,
        .config-card.dt-datetime .dt-datetime ,
        .config-card.st-asc .st-asc ,
        .config-card.st-desc .st-desc ,
        
        .config-card.scp-filled .scp-filled,
        .config-card.scp-not-filled .scp-not-filled,
        .config-card.scp-filled-percent .scp-filled-percent,
        .config-card.scp-not-filled-percent .scp-not-filled-percent{
          display:block;
        }
        .t-c-dt,.t-c-scp,.t-c-st{
          display:none;
        }
        .ce-fill-color-list{
          width: max-content;
          min-width: calc(var(--ce-space-16) * 2.5);
          padding-top: var(--ce-spacing-xs);
        }
        .ce-fill-color-list ce-list-item::part(root),
        .ce-fill-color-list ce-list-item::part(heading){
          display:flex;
          gap: var(--ce-space-2);
        }
        .ce-config-tag-select{
          max-width: calc(var(--ce-space-16) * 3.75) !important;
        }
        /* 表格弹出面板标题统一规格：14px / 500 / text-group。
           不沿用 ce-list-header 的 12px overline（那是列表内部分组标题档），
           弹层顶部标题与 14px 操作按钮同排，12px 会头轻脚重 */
        .ce-table-panel-title,
        .config-card ce-list-header{
          --ce-list-header-font-size: var(--ce-font-sm);
          --ce-list-header-font-weight: 500;
          --ce-list-header-letter-spacing: 0;
        }
        .ce-table-panel-title{
          font-size: var(--ce-font-sm);
          font-weight: 500;
          line-height: var(--ce-lineh-sm, 1.25);
          letter-spacing: 0;
          color: var(--ce-color-text-group);
        }
        /* 空值快捷条件：单个「未填写」标签按钮（选中=只看空值并禁用值输入）；已填写由值条件天然隐含，不再单列 */
        /* 快捷条件独占一行：不与标题/清空混排，后续新增条件可继续横向扩展并换行 */
        .ce-filter-fill-row{
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ce-space-1);
          margin-bottom: var(--ce-card-gap);
        }
        .ce-filter-fill-tag{
          cursor: pointer;
          user-select: none;
          --color: var(--ce-color-text-desc);
          color: var(--ce-color-text-desc);
          transition: color var(--ce-motion-duration-base);
        }
        .ce-filter-fill-tag:hover{
          --color: var(--ce-color-text);
          --ce-opacity-underlay: 0.16;
          color: var(--ce-color-text);
        }
        .ce-filter-fill-tag.is-active,
        .ce-filter-fill-tag.is-active:hover{
          --color: var(--ce-color-primary);
          --ce-opacity-underlay: 0.1;
          color: var(--ce-color-primary);
        }
      `
  }

  //////////////////////////////////// props
  @state sortable = false
  @state groupable = false
  @state colorable = false
  @state hidable = false
  @state singleSort = true
  @state sortedSize = 0
  @state settingsColDataType = ''
  @state settingsColProp = ''
  @state filterCondition = ''
  @state configSortedMap: Record<string, string> = {}
  @state configSettingsMap: Record<string, string[]> = {}
  @state statsColStatMap: Record<string, string>
  @state statsColValue = ''
  @state statsFns: any[] = []
  componentStateMap: WeakMap<CompElem, typeof this.statsColStatMap> = new WeakMap()

  @state allKindsOfTags: Record<string, string> = {}
  @state tagsOrUsers: Record<string, string>[] = []
  @state filteredTagsOrUsers: string[] = []
  @state filteredTags: string[] = []
  @state tagAppearance = ''
  @state colFilterFill = ''

  @state colAlignType: string = ''
  colAlignPane = createRef<HTMLElement>()
  colAlignList = createRef<HTMLElement>()

  @state fillColorConditions: Array<FillColorCondition> = []

  @state filterTextList: string[] = []

  fillColorTypes = [
    { value: 'row', label: '整行' },
    { value: 'col', label: '整列' },
    { value: 'cell', label: '单元格' }
  ]
  fillColorColumns: Array<{ value: string, label: string, dataType: string }> = []

  /////////////////////////////////// watches
  @watch('settingsColDataType')
  __watchSettingsColDataType(nv: string) {
    let cl = this.filterPane.current?.classList
    let cl2 = this.configPane.current?.classList
    let cl3 = this.statPane.current?.classList
    let ks = cl?.values() ?? cl2?.values() ?? cl3?.values() ?? []
    Array.from(ks).forEach(k => {
      if (k.indexOf('dt-') > -1) {
        cl?.remove(k)
        cl2?.remove(k)
        cl3?.remove(k)
      }
    })
    cl?.toggle('dt-' + nv, true)
    cl2?.toggle('dt-' + nv, true)
    cl3?.toggle('dt-' + nv, true)
    cl3?.toggle('dt-not-tag-text',
      this.settingsColDataType !== DataType.Tag
      && this.settingsColDataType !== DataType.Text
      && this.settingsColDataType !== DataType.Image
      && this.settingsColDataType !== DataType.User
    )
  }
  @watch(['configSortedMap', 'settingsColProp'], { deep: true })
  __watchConfigSortedMap(nv: Record<string, string>) {
    if (!this.configPane?.current) return

    let ascOrDesc = this.configSortedMap[this.settingsColProp]
    this.configPane.current?.querySelectorAll('ce-list.sort-pane ce-list-item').forEach(li => {
      li.toggleAttribute('active', li.getAttribute('name') === ascOrDesc)
    })

    let cl = this.configPane.current!.classList
    let ks = Array.from(cl.values())
    ks.forEach(k => {
      if (k.indexOf('st-') > -1)
        cl.remove(k)
    })
    cl.toggle('st-' + ascOrDesc, true)
  }
  @watch(['statsColStatMap', 'settingsColProp', 'statsColValue'], { deep: true })
  __watchStatsColStatMap(nv: Record<string, string>) {
    if (!this.statPane.current) return

    let cl = this.statPane.current!.classList
    let ks = Array.from(cl.values())
    ks.forEach(k => {
      if (k.indexOf('scp-') > -1)
        cl.remove(k)
    })
    cl.toggle('scp-' + this.statsColValue, true)
  }
  #lastFTU: Array<string>
  @watch('filteredTagsOrUsers')
  __watchFilteredTagsOrUsers(nv: Array<string>) {
    if (isEmpty(nv) && isEmpty(this.#lastFTU)) return
    if (isEqual(nv, this.#lastFTU)) return

    this.onFilterTag(nv)
    this.#lastFTU = nv
  }
  #lastFT: Array<string>
  /** 待执行的延时筛选：按 table + prop 登记，回调用发起时的快照落表，避免切列后写错列或互相覆盖 */
  #filterTimers = new Map<object, Map<string, ReturnType<typeof setTimeout>>>()
  private __scheduleFilter(table: Table | undefined, prop: string, filter: FilterType | null, condition: string) {
    if (!table) return
    let timers = this.#filterTimers.get(table)
    if (!timers) {
      timers = new Map()
      this.#filterTimers.set(table, timers)
    }
    const pending = timers.get(prop)
    if (pending) clearTimeout(pending)
    timers.set(prop, setTimeout(() => {
      timers!.delete(prop)
      table._setFilter(prop, filter, condition)
    }, 50))
  }

  @watch('filterTextList')
  __watchFilterTextList(nv: Array<string>) {
    if (isEmpty(nv) && isEmpty(this.#lastFT)) return
    if (isEqual(nv, this.#lastFT)) return

    this.onFilterText(nv)
    this.#lastFT = nv
  }
  @watch('colFilterFill')
  __watchFilterFill(nv: string, ov: string) {
  }

  @watch('fillColorConditions', { deep: true })
  __watchOp(nv: Array<Record<string, any>>, ov: [], src: string, subValue: string) {
    if (isBlank(subValue)) return

    if (src.length === 3) {
      let condi = nv[parseInt(src[1])]
      let k = src[2]
      if (k === 'operator') {
        condi.tooltip = find(Operators, op => op.value == subValue)?.tooltip
      } else if (k === 'column') {
        let col = this.fillColorColumns.find(col => col.value == subValue)!
        condi.dataType = col.dataType
        let fillColorOperators = flatMap(Operators, op => {
          if (op.applies) {
            return op.applies.includes(col.dataType) ? { label: op.label, tooltip: op.tooltip, value: op.value } : []
          } else {
            return { label: op.label, tooltip: op.tooltip, value: op.value }
          }
        })
        if (!fillColorOperators.some(f => f.value === condi.operator)) {
          condi.operator = ''
        }

        condi.operators = fillColorOperators
        let hasSelection = findIndex(fillColorOperators, op => op.value === condi.operator) > -1
        if (!hasSelection) {
          condi.operator = fillColorOperators[0].value
        }
      }
      if (subValue === '><' || subValue === '⊇' || subValue === '⊉') {
        let newVal: any = []
        if (condi.values && !isArray(condi.values)) {
          newVal.push(condi.values)
        }
        condi.values = newVal
      } else {
        if (isArray(condi.values)) {
          condi.values = condi.values[0]
        }
      }
    }
    setTimeout(() => {
      this.currentTable.setFillColor(this.fillColorConditions)
      setTimeout(() => {
        this.fillColorPanel?.relocate()
      }, 100);
    }, 0);
  }
  //////////////////////////////////// computed

  //////////////////////////////////// lifecycles
  constructor(...args: any[]) {
    super(...args)
  }

  render(): Template {
    return h`
    <!-- 填色面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="fill-color-panel">
    <div>
    ${ifTrue(this.overlayInitedList.includes('fill-color-panel'), () => h`
      <ce-card class="config-card col-config-card" style="min-width: calc(var(--ce-space-16) * 3.5);" ref="${this.fillColorPane}" >
        <header style="display: flex;justify-content: space-between;align-items: center;">
          <div style="color: var(--ce-color-text-desc);">设置填色</div>
          <ce-button slot="append" appearance="text" color="red" size="sm" style="padding: 0;" ripple="false" @click="${this.clearFills}">清空</ce-button>
        </header>
        <ce-list class="ce-fill-color-list" gap=".5rem">
          ${forEach(this.fillColorConditions, (condi, i) => i, (condi, i) => h`
            <ce-list-item ripple="false" appearance="pale" style="padding-inline: 0;gap: var(--ce-space-4)">
              <ce-input-color ${model(condi.color)}></ce-input-color>
              <ce-select ${model(condi.type)} .data="${this.fillColorTypes}" style="width: calc(var(--ce-space-16) * 1.5);min-width: calc(var(--ce-space-16) * 1.5);"></ce-select>
              <ce-select ${model(condi.column)} .data="${this.fillColorColumns}" style="width: calc(var(--ce-space-16) * 2);min-width: calc(var(--ce-space-16) * 2);"></ce-select>
              <ce-tooltip .content="${condi.tooltip}" placement="top" ${show(this.fillColorConditions[i].type != 'col')}>
                <ce-select ${model(condi.operator)} .data="${condi.operators}" style="width: calc(var(--ce-space-16) * 0.875);min-width: calc(var(--ce-space-16) * 0.875);">
                </ce-select>
              </ce-tooltip>
              <span ${show(condi.type != 'col' && condi.operator != '∄' && condi.operator != '∃')}>
              ${when(condi.dataType, [
      [(v: string) => v === 'tag' || v === 'user', () => h`
                      ${ifElse(condi.dataType === DataType.Tag,
        () => h`<ce-select class="ce-config-tag-select" collapse-items="3" tags ?multiple="${condi.operator == '⊇' || condi.operator == '⊉'}" .data="${this.getFillColorTags(condi.column, condi.dataType)}" ${model(condi.values)}>
          ${slot((data) => h`<ce-tag color="${data.color}" round="pill" size="sm" style="display:inline-block;">${data.label}</ce-tag>`, 'tag')}
          ${slot((data) => h`<ce-tag color="${data.color}" round="pill" size="sm" style="display:inline-block;">${data.label}</ce-tag>`, 'option')}
        </ce-select>`
        , () => h`222`)}
                `],
      [(v: string) => v === 'number' && condi.operator == '><', () => h`<ce-input-number-range ${model(condi.values)} style="width: calc(var(--ce-space-16) * 3.5);min-width: calc(var(--ce-space-16) * 3.5);" .placeholder="${['最小值', '最大值']}" maxlength="100" clearable></ce-input-number-range>`],
      [(v: string) => (v === 'date' || v === 'datetime') && condi.operator != '><', () => h`<ce-input-date maxlength="12" ${model(condi.values)} clearable style="width: calc(var(--ce-space-16) * 2);min-width: calc(var(--ce-space-16) * 2);"></ce-input-date>`],
      [(v: string) => (v === 'date' || v === 'datetime') && condi.operator == '><', () => h`<ce-input-date-range maxlength="12" ${model(condi.values)} clearable></ce-input-date-range>`],
      [() => true, () => h`<ce-input ${model(condi.values)} style="width: calc(var(--ce-space-16) * 2.5);min-width: calc(var(--ce-space-16) * 2.5);" size="md" density="default" maxlength="20" clearable ></ce-input>`]
    ])}
              </span>
              <ce-button slot="append" prop="${condi.id}" appearance="subtle" size="md" @click="${this.delFillColorCondition}" .icon="${Close}"></ce-button>
            </ce-list-item>
          `)}
        </ce-list>
        <ce-button slot="actions" appearance="pale" color="gray" size="sm" style="margin-top: var(--ce-spacing-md);" .icon="${Plus}" @click="${this.addFillCondition}">添加条件</ce-button>
      </ce-card>
    `)}
    </div>
    </ce-overlay>
    <!-- 过滤面板 -->
    <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="filter-panel">
    <div>
    ${ifTrue(this.overlayInitedList.includes('filter-panel'), () => h`
      <ce-card class="config-card col-config-card" style="min-width: calc(var(--ce-space-16) * 3.5);" ref="${this.filterPane}" >
        <header style="display: flex;justify-content: space-between;align-items: center;">
          <div class="ce-table-panel-title">快捷筛选</div>
          <ce-button slot="append" appearance="text" color="red" size="sm" style="padding: 0;" ripple="false" @click="${this.clearInput}">清空</ce-button>
        </header>
        <div class="ce-filter-fill-row">
          ${ifElse(this.colFilterFill === MetricType.NotFilled,
      () => h`<ce-tag class="ce-filter-fill-tag is-active" size="sm" @click="${this.onFilterFillToggle}">${get(STATS_METRICS_BASE, [MetricType.NotFilled, 'k'])}</ce-tag>`,
      () => h`<ce-tag class="ce-filter-fill-tag" size="sm" @click="${this.onFilterFillToggle}">${get(STATS_METRICS_BASE, [MetricType.NotFilled, 'k'])}</ce-tag>`)}
        </div>
        <div class="t-c-dt dt-number">
          <ce-input-number-range class="ce-table-filter-number" style="width: calc(var(--ce-space-16) * 4)" .placeholder="${['最小值', '最大值']}" maxlength="100" ?disabled="${this.colFilterFill === MetricType.NotFilled}" @change="${this.onFilterNumber}" @clear="${this.onFilterNumber}" clearable></ce-input-number-range>
        </div>
        <ce-input-tag class="t-c-dt dt-text ce-table-filter-text" placeholder="输入后回车添加，可多个" maxlength="100" ?disabled="${this.colFilterFill === MetricType.NotFilled}" ${model(this.filterTextList)} @blur="${this.onFilterTextBlur}" clearable></ce-input-tag>
        <div class="t-c-dt dt-date" >
          <ce-input-date-range class="ce-table-filter-date" maxlength="12" ?disabled="${this.colFilterFill === MetricType.NotFilled}" @change="${this.onFilterDate}" @clear="${this.onFilterDate}" clearable></ce-input-date-range>
        </div>
        <div class="t-c-dt dt-time">
          <ce-input-time class="ce-table-filter-time" hide-hint density="compact" clearable maxlength="8" ?disabled="${this.colFilterFill === MetricType.NotFilled}" @change="${this.onFilterTime}" @clear="${this.onFilterTime}" ></ce-input-time>
            ~ 
          <ce-input-time class="ce-table-filter-time" hide-hint density="compact" clearable maxlength="8" ?disabled="${this.colFilterFill === MetricType.NotFilled}" @change="${this.onFilterTime}" @clear="${this.onFilterTime}" ></ce-input-time>
        </div>
        <div class="t-c-dt dt-datetime" >
          <ce-input-date-range type="datetime" class="ce-table-filter-datetime" maxlength="19" ?disabled="${this.colFilterFill === MetricType.NotFilled}" @change="${this.onFilterDateTime}" @clear="${this.onFilterDateTime}" clearable></ce-input-date-range>
        </div>
        <div class="t-c-dt dt-tag dt-user">
          <ce-list-picker multiple filterable .data="${this.tagsOrUsers}" maxHeight="300" ?disabled="${this.colFilterFill === MetricType.NotFilled}" ${model(this.filteredTagsOrUsers)} ref="${this.filterPaneSelectPanel}">
            ${slot((data) => h`
              ${ifElse(this.settingsColDataType === DataType.Tag,
      () => h`<ce-tag color="${data.color}" round="pill" appearance="${this.tagAppearance ?? 'pale'}" size="sm" style="display:inline-block;max-width: 80%">${data.label}</ce-tag>`
      , () => h`<ce-tag round="pill" class="user" size="sm" style="display:inline-block;max-width: 80%;padding-left: 0;overflow: hidden;text-overflow: ellipsis;">
              <ce-avatar style="margin-right: var(--ce-spacing-sm);vertical-align: bottom;height: var(--ce-space-6);width: auto;aspect-ratio:1;" size="xs" ?image="${data.image}"></ce-avatar>
              <span>${data.label}</span></ce-tag>`)}
            `, 'option')}
          </ce-list-picker>
        </div>
      </ce-card>
    `)}
    </div>
    </ce-overlay>
    <!-- 操作面板 -->
    <ce-overlay surface placement="bottom-start" close-on-click opacity="0.25" class="config-panel">
    <div>
    ${ifTrue(this.overlayInitedList.includes('config-panel'), () => h`
      <ce-card class="config-card col-config-card" style="min-width: calc(var(--ce-space-16) * 3.5);" ref="${this.configPane}">
        <ce-list class="sort-pane" nav gap=".2rem" selectable style="min-width: calc(var(--ce-space-16) * 2.5);padding-block: var(--ce-spacing-xs)" @select="${this.onSort}">
          <ce-list-header density="compact">快捷操作</ce-list-header>
          <ce-list-item ${show(this.sortable)} ?disabled="${!this.singleSort && this.sortedSize >= MAX_SORT_COUNT && !this.configSortedMap[this.settingsColProp]}" name="${SortType.Asc}" value="${SortType.Asc}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon slot="append" class="t-c-st st-asc" .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
            <ce-icon .svg="${SortUp}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>
            按 [
            <span class="t-c-dt dt-number">0 - 9</span>
            <span class="t-c-dt dt-text dt-tag dt-user">A - Z</span>
            <span class="t-c-dt dt-date dt-time dt-datetime">早 - 晚</span>] 排序
          </ce-list-item>
          <ce-list-item ${show(this.sortable)} ?disabled="${!this.singleSort && this.sortedSize >= MAX_SORT_COUNT && !this.configSortedMap[this.settingsColProp]}" name="${SortType.Desc}" value="${SortType.Desc}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <div slot="append" >
              <ce-icon class="t-c-st st-desc" .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
            </div>
            <ce-icon .svg="${SortDown}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>
            按 [
            <span class="t-c-dt dt-number">9 - 0</span>
            <span class="t-c-dt dt-text dt-tag dt-user">Z - A</span>
            <span class="t-c-dt dt-date dt-time dt-datetime">晚 - 早</span>] 排序
          </ce-list-item>
        </ce-list>
        <ce-divider color="Gainsboro"></ce-divider>
        <ce-list nav gap=".2rem" selectable multiple style="min-width: calc(var(--ce-space-16) * 2.5);padding-top: var(--ce-spacing-xs)" @select="${this.onSettings}">
          ${ifTrue(this.colorable, () => h`
            <ce-list-item selectable="false" value="${Operation.FillColor}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
              <ce-icon .svg="${FillColor}" size="xs" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>
              整列填色
            </ce-list-item>
            <ce-divider color="Gainsboro"></ce-divider>
          `)}
          <ce-list-item ${show(this.groupable)} value="${Operation.Group}" ?active="${this.configSettingsMap[this.settingsColProp]?.includes(Operation.Group)}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <div slot="append" >
              ${ifElse(this.configSettingsMap[this.settingsColProp]?.includes(Operation.Group), () => h`<ce-icon .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>`, () => h``)}
            </div>
            <ce-icon .svg="${Group}" size="xs" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>
            按值分组
          </ce-list-item>
          <ce-list-item value="${Operation.Freeze}" ?active="${this.configSettingsMap[this.settingsColProp]?.includes(Operation.Freeze)}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <div slot="append" >
              ${ifElse(this.configSettingsMap[this.settingsColProp]?.includes(Operation.Freeze), () => h`<ce-icon .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>`, () => h``)}
            </div>
            <ce-icon .svg="${Pin}" size="xs" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>
            冻结
          </ce-list-item>
          <ce-list-item class="hide-col" ${show(this.hidable)} value="hide" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${EyeClosed}" size="xs" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>
            隐藏
          </ce-list-item>
          <ce-list-item ripple="false" value="${Operation.Align}" hoverable style="padding-inline: var(--ce-spacing-md)" @click.capture.stop="${this.openAlignPane}">
            <ce-icon .svg="${AlignCenter}" size="xs" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>
            对齐方式
            <ce-icon slot="append" .svg="${CaretRight}" size="sm" style="color: var(--ce-color-text);"></ce-icon>
          </ce-list-item>
        </ce-list>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <!-- 对齐面板 -->
    <ce-overlay surface placement="right-start" close-on-click opacity="0.25" class="col-align-panel">
      <div>
    ${ifTrue(this.overlayInitedList.includes('col-align-panel'), () => h`
      <ce-card class="config-card col-config-card" style="min-width: calc(var(--ce-space-16) * 3.5);max-width: calc(var(--ce-space-16) * 4);" ref="${this.colAlignPane}" >
        <ce-list ref="${this.colAlignList}" nav gap=".2rem" class="align-list" selectable style="min-width: calc(var(--ce-space-16) * 2.5);padding: var(--ce-spacing-xs)" @select="${this.onAlignChange}" ${model(this.colAlignType, 'select')}>
          <ce-list-item value="${AlignType.Justify}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${AlignJustify}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>默认
            <ce-icon slot="append" ${show(this.colAlignType === AlignType.Justify)} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
          </ce-list-item>
          <ce-list-item value="${AlignType.Left}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${AlignLeftBlock}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>居左
            <ce-icon slot="append" ${show(this.colAlignType === AlignType.Left)} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
          </ce-list-item>
          <ce-list-item value="${AlignType.Center}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${AlignCenterBlock}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>居中
            <ce-icon slot="append" ${show(this.colAlignType === AlignType.Center)} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
          </ce-list-item>
          <ce-list-item value="${AlignType.Right}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon .svg="${AlignRightBlock}" size="md" style="color: var(--ce-color-text-secondary);padding-right: var(--ce-spacing-md)"></ce-icon>居右
            <ce-icon slot="append" ${show(this.colAlignType === AlignType.Right)} .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
          </ce-list-item>
        </ce-list>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    <!-- 统计面板 -->
    <ce-overlay surface placement="top-end" auto-active close-on-click opacity="0.25" class="stats-panel">
    <div>
    ${ifTrue(this.overlayInitedList.includes('stats-panel'), () => h`
      <ce-card class="config-card col-config-card" ref="${this.statPane}">
        <ce-list ref="${this.statsList}" gap=".2rem" nav selectable style="min-width: calc(var(--ce-space-16) * 2.5);" @select="${this.onStat}" ${model(this.statsColValue, 'select')}>
          <ce-list-header density="compact">设置统计指标</ce-list-header>
          ${forEach(this.statsFns, fn => fn.value, fn => h`
            <ce-list-item value="${fn.value}"  hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
              <ce-icon slot="append"  .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
              ${fn.name}
            </ce-list-item>
          `)}
          <ce-divider></ce-divider>
          <ce-list-item value="${MetricType.Filled}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon slot="append" class="t-c-scp scp-filled" .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
            ${get(STATS_METRICS_BASE, [MetricType.Filled, 'k'])}
          </ce-list-item>
          <ce-list-item value="${MetricType.NotFilled}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon slot="append" class="t-c-scp scp-not-filled" .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
            ${get(STATS_METRICS_BASE, [MetricType.NotFilled, 'k'])}
          </ce-list-item>
          <ce-list-item value="${MetricType.FilledPercent}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon slot="append" class="t-c-scp scp-filled-percent" .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
            ${get(STATS_METRICS_BASE, [MetricType.FilledPercent, 'k'])}
          </ce-list-item>
          <ce-list-item value="${MetricType.NotFilledPercent}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            <ce-icon slot="append" class="t-c-scp scp-not-filled-percent" .svg="${Check}" size="md" style="color: var(--ce-color-primary)"></ce-icon>
            ${get(STATS_METRICS_BASE, [MetricType.NotFilledPercent, 'k'])}
          </ce-list-item>
          <ce-list-item value="${MetricType.None}" hoverable appearance="pale" style="padding-inline: var(--ce-spacing-md)">
            ${get(STATS_METRICS_BASE, [MetricType.None, 'k'])}
          </ce-list-item>
        </ce-list>
      </ce-card>
      `)}
      </div>
    </ce-overlay>
    `
  }
  configAnchor: HTMLElement
  open(table: Table, prop: string, dataType: string, type: number, btn: HTMLElement, filterCondition?: string, side = false) {
    dataType = dataType || 'text'

    switch (type) {
      case ColumnConfigPane.Filter:
        if (!this.overlayInitedList.includes('filter-panel')) {
          this.overlayInitedList = [...this.overlayInitedList, 'filter-panel']

          this.nextTick(() => {
            this.open(table, prop, dataType, type, btn, filterCondition, side)
          })
          return
        }
        break
      case ColumnConfigPane.Config:
        if (!this.overlayInitedList.includes('config-panel')) {
          this.overlayInitedList = [...this.overlayInitedList, 'config-panel']

          this.nextTick(() => {
            this.open(table, prop, dataType, type, btn, filterCondition, side)
          })
          return
        }
        break;
      case ColumnConfigPane.Stats:
        if (!this.overlayInitedList.includes('stats-panel')) {
          this.overlayInitedList = [...this.overlayInitedList, 'stats-panel']

          this.nextTick(() => {
            this.open(table, prop, dataType, type, btn, filterCondition, side)
          })
          return
        }
        break;
      case ColumnConfigPane.FillColor:
        if (!this.overlayInitedList.includes('fill-color-panel')) {
          this.overlayInitedList = [...this.overlayInitedList, 'fill-color-panel']

          this.nextTick(() => {
            this.open(table, prop, dataType, type, btn, filterCondition, side)
          })
          return
        }
        break;
    }

    this.currentTable = table
    const col = table._fieldMap?.get(prop)
    this.sortable = col?.sortable ?? false
    this.groupable = col?.groupable ?? false
    this.colorable = col?.colorable ?? false
    if (col?.multiple) {
      this.sortable = this.groupable = false
    }
    this.hidable = col?.hidable ?? false
    this.singleSort = table.singleSort

    this.settingsColProp = prop ?? ''
    this.configAnchor = btn

    if (this.settingsColDataType == dataType) {
      this.__watchSettingsColDataType(dataType)
    } else {
      this.settingsColDataType = dataType
    }

    this.statsColStatMap = this.componentStateMap.get(table) || {}
    this.statsColValue = (this.statsColStatMap ?? [])[this.settingsColProp] ?? ''
    if (this.statsColValue === MetricType.None) {
      this.statsColValue = ''
    }

    // 「已填写」不再由界面暴露：旧配置/外部残留的 filled 在打开面板时清掉，避免出现不可见的持久筛选
    if (table.__filterFillMap[prop] && table.__filterFillMap[prop] !== MetricType.NotFilled) {
      table._setFilterFill(prop, '')
    }
    this.colFilterFill = table.__filterFillMap[prop] ?? ''

    if (ColumnConfigPane.Filter === type) {
      if (dataType === DataType.Tag) {
        this.tagAppearance = col!.tagAppearance
        this.allKindsOfTags = table._tagColorMap.get(prop)!
        this.tagsOrUsers = map(this.allKindsOfTags, (v, k) => {
          return {
            label: k,
            value: k,
            color: v
          }
        })
        table.emit(TableEvents.SetFilterList, {
          type: dataType, prop, list: this.tagsOrUsers, setter: (items: Record<string, any>[]) => {
            this.tagsOrUsers = items
          }
        })
        //非对象颜色定义仅支持字符搜索
        if (!isObject(this.allKindsOfTags)) {
          this.settingsColDataType = dataType = DataType.Text
        }
      } else if (dataType === DataType.User) {
        let users = groupBy(table.data, row => {
          let val = row[prop]
          if (isArray<any>(val)) {
            return val[0]
          }
          return val
        })
        set(users, null + '', null)
        set(users, undefined + '', null)
        let ca = col?.avatarField
        let cf = col?.avatarColor

        this.tagsOrUsers = flatMap(users, (v, k) => {
          if (!v) return []
          let rs = {
            label: k,
            value: k,
            image: '',
            color: cf!
          }
          if (ca) {
            let imgs = get<any>(v[0], ca!)
            if (isArray<string>(imgs)) {
              rs.image = imgs[0]
            } else if (isString(imgs)) {
              rs.image = imgs
            }
          }
          return rs
        }) as any

        table.emit(TableEvents.SetFilterList, {
          type: dataType, prop, list: this.tagsOrUsers, setter: (items: Record<string, any>[]) => {
            this.tagsOrUsers = items
          }
        })

        if (this.filterPaneSelectPanel.current && this.filterPaneSelectPanel.current.scroller) this.filterPaneSelectPanel.current.scroller.y = 0
      }
      if (dataType === DataType.Tag || dataType === DataType.User) {
        let conditions = groupBy((table.__tableBar ?? table.__cardGridBar)?.filterList ?? [], v => v.prop)
        if (conditions[prop]) {
          // 摘要是值条件与空值条件的合集，回显标签选择器时只取值条件（kind !== 'fill'）
          const valueCond = conditions[prop].find((c: any) => c.kind !== 'fill')
          this.filteredTagsOrUsers = valueCond ? compact(split(valueCond.search, ',')) : []
        } else {
          this.filteredTagsOrUsers = []
        }
      }
    }

    switch (type) {
      case ColumnConfigPane.Filter:
        let input = this.filterPane.current?.querySelector('.dt-' + dataType)

        if (!this.overlayInitedList.includes('filter-panel'))
          this.overlayInitedList = [...this.overlayInitedList, 'filter-panel']

        if (input?.classList.contains('dt-tag')) {
          this.filteredTags = parseJSON<string[]>((filterCondition + '') || '[]')
        } else if (input?.classList.contains('dt-text')) {
          const cond = (filterCondition ?? '') + ''
          const parsed = parseJSON<any>(cond)
          const list = isArray(parsed) ? map(parsed, (v: any) => v + '') : (isBlank(cond) ? [] : [cond])
          this.#lastFT = list
          this.filterTextList = list
        } else {
          let inputRangeEl = input?.querySelector('ce-input-number-range,ce-input-date-range') as any
          if (inputRangeEl) {
            let condi: Record<string, string> = parseJSON<{}>(filterCondition ?? '{}')
            inputRangeEl.value = [condi.min ?? '', condi.max ?? '']
          }
        }
        this.nextTick(() => {
          this.filterPaneSelectPanel.current?.resetVirtualized()
        })
        this.filterPanel?.openBy(btn, side ? 'right-start' : undefined)
        break;
      case ColumnConfigPane.Config:
        this.configPanel?.openBy(btn)
        break;
      case ColumnConfigPane.Stats:
        let fns = map(STATS_METRICS[this.settingsColDataType], ({ k }, fnName) => {
          return { name: k, value: fnName }
        })

        table.emit(TableEvents.BeforeDoStats, {
          fns: Object.freeze(fns), setter: (fnAry: typeof fns) => {
            fns = fnAry
            assign(table.extStatsMap, fns)
          }
        })

        this.statsFns = fns
        this.statsPanel?.openBy(btn)
        // 面板首次挂载时列表的初始 select 会丢，内容就绪后按当前列重新回填选中项
        this.nextTick(() => {
          (this.statsList.current as any)?.updateProps({ select: this.statsColValue })
        })
        break;
      case ColumnConfigPane.FillColor:
        let allTypes = union(...map(Operators, op => op.applies))
        each(allTypes, (t: string) => {
          FillColorOperatorsMap[t] = filter(Operators, op => op.applies ? op.applies.includes(t) : true)
        })
        this.fillColorConditions = clone(table.fillColorConditions)

        this.fillColorColumns = flatMap<any>(table.getAllValidCols(SCROLLER_COL_PROP, ColumnProp.Index, ColumnProp.Selection), col => col.colorable ? ({ value: col.prop, label: col.label, dataType: col.dataType }) : [])
        this.fillColorPanel?.openBy(btn)
        break;
    }
    this.nextTick(() => {
      this.forceUpdate()
    })

    if (!prop) return

    if (!this.configSettingsMap[this.settingsColProp]) {
      this.configSettingsMap[this.settingsColProp] = []
    }

    this.configSortedMap = {}
    each(table.sortOrders, ({ prop, sort }) => {
      this.configSortedMap[prop] = sort
    })
    this.sortedSize = table.sortOrders.length

    let groupCols = map(table.groupOrders, o => o.prop)
    if (groupCols.length > 0 && includes(groupCols, prop) && !this.configSettingsMap[prop].includes(Operation.Group)) {
      this.configSettingsMap[prop].push(Operation.Group)
    } else if (groupCols.length < 1) {
      each(this.configSettingsMap, (v: string[]) => {
        remove(v, x => x === Operation.Group)
      })
    } else {
      each(this.configSettingsMap, (v: string[], p) => {
        if (includes(groupCols, prop)) return
        remove(v, x => x === Operation.Group)
      })
    }

    let hiddenCols = table._hiddenFieldList
    if (!includes(hiddenCols, prop) && this.configSettingsMap[prop].includes('hide')) {
      remove(this.configSettingsMap[prop], x => x === Operation.Hide)
      this.configPane.current?.querySelector('.hide-col')?.removeAttribute('active')
    }

    if (table.columnAlign && table.columnAlign[prop]) {
      this.colAlignType = table.columnAlign[prop]!
    } else {
      this.colAlignType = AlignType.Justify
    }
  }
  /////////////////////////////////////////////////// filters
  /** 「未填写」标签按钮：点击切换，选中时清空该列值条件并禁用值输入；再次点击取消 */
  onFilterFillToggle() {
    let active = this.colFilterFill === MetricType.NotFilled
    if (!active) this.clearFilterValue()
    this.colFilterFill = active ? '' : MetricType.NotFilled
    this.onFilterFill()
  }
  onFilterFill() {
    let table = this.currentTable
    table?._setFilterFill(this.settingsColProp, this.colFilterFill ?? '')
  }
  /** 值条件生效时清掉空值 chip 高亮（底层 __filterFillMap 由 FieldContainer 互斥清理） */
  resetFillChip() {
    if (this.colFilterFill) this.colFilterFill = ''
  }
  /** 清空当前列的值条件（不动空值条件），供空值 chip 互斥切换使用 */
  clearFilterValue() {
    let inputs = this.filterPane.current?.querySelectorAll<ControlBox>(`
      .t-c-dt.dt-${this.settingsColDataType} ce-input-number-range,
      .t-c-dt.dt-${this.settingsColDataType} ce-input,
      .t-c-dt.dt-${this.settingsColDataType} ce-input-tag,
      .t-c-dt.dt-${this.settingsColDataType} ce-input-date-range,
      .t-c-dt.dt-${this.settingsColDataType} ce-input-time`)
    inputs?.forEach(el => {
      el.clear()
    })
    this.filterCondition = ''
    if (this.settingsColDataType === DataType.Tag || this.settingsColDataType === DataType.User) {
      this.filteredTags = []
      this.filteredTagsOrUsers = []
    }
    if (this.settingsColDataType === DataType.Text) {
      this.#lastFT = []
      this.filterTextList = []
    }
  }
  onFilterDate(obj: Record<string, any>) {
    return this._onFilterDateTime('d', obj)
  }
  onFilterDateTime(obj: Record<string, any>) {
    return this._onFilterDateTime('m', obj)
  }
  onFilterTime() {
    let inputs = this.filterPane.current?.querySelectorAll<any>('ce-input-time.ce-table-filter-time')
    let minV = inputs?.[0]?.value ?? ''
    let maxV = inputs?.[1]?.value ?? ''
    const empty = isBlank(minV) && isBlank(maxV)
    this.filterCondition = empty ? '' : `{ min: "${minV}", max: "${maxV}" } `
    let table = this.currentTable
    this.resetFillChip()
    table?._setFilter(this.settingsColProp, empty ? null : FilterType.Time, this.filterCondition)
  }
  _onFilterDateTime(type: string, obj: Record<string, any>) {
    let { value } = obj
    let minV = formatDate(value[0], type === 'd' ? 'yyyy/MM/dd' : 'yyyy/MM/dd HH:mm')
    let maxV = formatDate(value[1], type === 'd' ? 'yyyy/MM/dd' : 'yyyy/MM/dd HH:mm')
    const empty = isBlank(minV) && isBlank(maxV)
    this.filterCondition = empty ? '' : `{ min: "${minV}", max: "${maxV}", type: "${type}" } `

    let table = this.currentTable
    this.resetFillChip()
    table?._setFilter(this.settingsColProp, empty ? null : FilterType.DateTime, this.filterCondition)
  }
  onFilterNumber(obj: Record<string, any>) {
    let value = obj?.value ?? obj?.detail?.value ?? []
    let minV = value[0]
    let maxV = value[1]
    // 不能直接用 isNaN 判空：isNaN(null)/isNaN('') 都会把空值转成 0 从而判成非空，
    // 导致清空数字范围后仍残留一条空条件，筛选按钮保持选中态。
    const minEmpty = minV === null || minV === undefined || (typeof minV === 'string' && isBlank(minV)) || isNaN(minV)
    const maxEmpty = maxV === null || maxV === undefined || (typeof maxV === 'string' && isBlank(maxV)) || isNaN(maxV)
    const empty = minEmpty && maxEmpty
    this.filterCondition = empty ? '' : `{ min:${minEmpty ? '""' : minV}, max:${maxEmpty ? '""' : maxV} } `
    let table = this.currentTable
    this.resetFillChip()
    table?._setFilter(this.settingsColProp, empty ? null : FilterType.Number, this.filterCondition)
  }
  onFilterText(values: string[]) {
    const list = compact(values ?? [])
    this.filterCondition = isEmpty(list) ? '' : JSON.stringify(list)
    const prop = this.settingsColProp
    const condition = this.filterCondition
    this.resetFillChip()
    // 多值标签输入不关闭面板，便于连续添加/删除多个值后实时看到过滤结果
    this.__scheduleFilter(this.currentTable, prop, isEmpty(list) ? null : FilterType.Text, condition)
  }
  onFilterTextBlur(obj: Record<string, any>) {
    if (this.colFilterFill === MetricType.NotFilled) return
    const value = String(obj?.value ?? '').trim()
    if (isBlank(value)) return

    const inputTag = this.filterPane.current?.querySelector('ce-input-tag.ce-table-filter-text') as any
    inputTag?.inputEl?.clear()
    if (this.filterTextList.includes(value)) return
    this.filterTextList = [...this.filterTextList, value]
  }
  onFilterTag(selection: string[]) {
    this.filterCondition = isEmpty(selection) ? '' : JSON.stringify(selection)
    const prop = this.settingsColProp
    const condition = this.filterCondition
    const filter = isEmpty(selection) ? null : this.settingsColDataType as any
    this.filteredTags = selection
    this.resetFillChip()
    this.__scheduleFilter(this.currentTable, prop, filter, condition)
  }
  clearInput() {
    let inputs = this.filterPane.current?.querySelectorAll<ControlBox>(`
      .t-c-dt.dt-${this.settingsColDataType} ce-input-number-range,
      .t-c-dt.dt-${this.settingsColDataType} ce-input,
      .t-c-dt.dt-${this.settingsColDataType} ce-input-tag,
      .t-c-dt.dt-${this.settingsColDataType} ce-input-date-range,
      .t-c-dt.dt-${this.settingsColDataType} ce-input-time`)

    inputs?.forEach(el => {
      el.clear()
    })
    this.colFilterFill = ''
    this.onFilterFill()
    this.filterCondition = ''
    if (this.settingsColDataType === DataType.Tag || this.settingsColDataType === DataType.User) {
      this.filteredTags = []
      this.filteredTagsOrUsers = []
    }
    if (this.settingsColDataType === DataType.Text) {
      this.#lastFT = []
      this.filterTextList = []
    }
    let table = this.currentTable
    const prop = this.settingsColProp

    this.filterPanel?.close()
    this.__scheduleFilter(table, prop, null, '')
  }
  /////////////////////////////////////////////////// configs
  onSort(obj: Record<string, any>) {
    this.configPanel?.close()

    let { item } = obj
    let table = this.currentTable
    const prop = this.settingsColProp

    setTimeout(() => {
      if (this.configSortedMap[prop] != item.value) {
        this.configSortedMap[prop] = item.value
        table._setSort(prop, item.value)
      } else {
        this.configSortedMap[prop] = ''
        table._setSort(prop, null)
      }
    }, 100);
  }
  onSettings(obj: Record<string, any>) {
    let { selection, item } = obj
    let table = this.currentTable
    let settings = selection//map(keys(selection), (item: ListItem) => item.value)
    let lastSettings = this.configSettingsMap[this.settingsColProp]
    let ex = except(settings, lastSettings ?? [])
    if (isEmpty(ex) && settings.length > 0) {
      remove(lastSettings, x => x === settings[0])
      this.configSettingsMap[this.settingsColProp] = clone(lastSettings)
      this.configPanel?.close()
      if (item.value === Operation.Group) {
        table._toggleGroupColumn(this.settingsColProp)
      }
      return
    }

    if (includes(item.value, Operation.Freeze)) {
      let clear = includes(lastSettings, Operation.Freeze)
      table._fixColumn(this.settingsColProp, clear)
      if (clear) {
        remove(settings, x => x === Operation.Freeze)
      }
    } else if (includes(item.value, Operation.Hide)) {
      table._hideField(this.settingsColProp)
    } else if (includes(item.value, Operation.Group)) {
      table._toggleGroupColumn(this.settingsColProp)
    } else if (includes(item.value, Operation.FillColor)) {
      this.open(table, this.settingsColProp, this.settingsColDataType, ColumnConfigPane.FillColor, this.configAnchor)
      this.addFillCondition(this.settingsColProp)
    }
    this.configSettingsMap[this.settingsColProp] = clone(settings)
    this.configPanel?.close()
  }
  /////////////////////////////////////////////////// stats
  @debounced(500)
  onStat(e?: Record<string, any> | Table) {
    let table = this.currentTable || e
    let statsColStatMap: Record<string, any> | undefined = this.componentStateMap.get(table)
    if (!statsColStatMap) {
      this.statsColStatMap = statsColStatMap = {}
      this.componentStateMap.set(table, statsColStatMap)
    } else {
      this.statsColStatMap = statsColStatMap
    }

    let prop
    if (e instanceof Table) {
      table._columnFootMap.forEach(cf => {
        if (isString(cf.stats) && cf.stats !== 'none') {
          statsColStatMap[cf.prop] = cf.stats
        }
      })
      if (isEmpty(statsColStatMap)) return;
    } else {
      let { item } = e!
      let statType = item.value
      prop = this.settingsColProp
      statsColStatMap[prop] = statType
      this.statsColValue = statType
      // 这里需要直接调用组件的更新props方法，该方法用于在组件原生环境调用时更新props
      table._columnFootMap.get(prop)?.updateProps({ stats: statType })
    }

    table._setStat(statsColStatMap, STATS_METRICS_BASE, STATS_METRICS, prop)
    this.statsPanel?.close()
  }
  /////////////////////////////////////////////////// align
  openAlignPane(obj: Record<string, any>) {
    if (!this.overlayInitedList.includes('col-align-panel')) {
      this.overlayInitedList = [...this.overlayInitedList, 'col-align-panel']

      this.nextTick(() => {
        this.colAlignPanel?.openBy(obj.target as HTMLElement)
        this._syncColAlignSelect()
      })
      return
    }
    this.colAlignPanel?.openBy(obj.target as HTMLElement)
    this._syncColAlignSelect()
  }
  /** 列表在面板首次挂载时传不到受控 select，打开后按当前列的对齐方式回填选中项 */
  _syncColAlignSelect() {
    this.nextTick(() => {
      (this.colAlignList.current as any)?.updateProps({ select: this.colAlignType })
    })
  }
  onAlignChange(obj: Record<string, any>) {
    let { selection } = obj
    this.colAlignType = selection[0]
    Overlay.closeAll()
    let table = this.currentTable
    table._setAlign(this.settingsColProp, selection[0])
  }
  /////////////////////////////////////////////////// fill color
  getFillColorTags(prop: string, dataType: string) {
    this.allKindsOfTags = this.currentTable._tagColorMap.get(prop)!
    let rs = map(this.allKindsOfTags, (v, k) => {
      return {
        label: k,
        value: k,
        color: v
      }
    })
    return rs
  }
  clearFills() {
    let table = this.currentTable
    table.clearFillColor()
    this.fillColorConditions = []

    setTimeout(() => {
      this.currentTable.setFillColor(this.fillColorConditions)
      setTimeout(() => {
        this.fillColorPanel?.relocate()
      }, 100);
    }, 0);
  }
  delFillColorCondition(obj: Record<string, any>) {
    let fcid = obj.target.getAttribute('prop')

    this.currentTable.delFillColorCondition(fcid)

    let table = this.currentTable
    this.fillColorConditions = table.fillColorConditions
  }
  addFillCondition(prop?: string) {
    if (!isString(prop)) prop = ''

    this.currentTable.addFillCondition({
      id: uuid(),
      type: 'col',
      color: '',
      column: prop ?? this.settingsColProp ?? '',
      operator: '',
      tip: '',
      values: ''
    })

    let table = this.currentTable
    this.fillColorConditions = table.fillColorConditions
  }
}
