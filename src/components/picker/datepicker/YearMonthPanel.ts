import { classes, css, csscope, Csscope, debounced, emits, forEach, h, ifTrue, prop, query, QueryCache, state, tag, Template, watch } from "compelem";
import { formatDate, identity, isBlank, range } from "myfx";
import { AppearanceElem } from "../../../base/Appearance";
import { Virtualized } from "../../../mixins/Virtualized";
import { Scroller } from "../../datadisplay/scroller/Scroller";
import style from "./yearStyle.scss?tmpl";
import { FADE_CSS } from "../../../css/transition";
const MIN_YEAR = 1970
const MAX_YEAR = 2100
/** 多列网格模式的年份列数，日期选择器的年份面板沿用 */
const COLUMN_SIZE = 4
/** 多列网格模式行高：需与月份区的圆形直径协调 */
const GRID_ROW_H = 60
/** 单列列表模式行高：240px 面板恰好 8 整行，不会在底边露出半行 */
const LIST_ROW_H = 30
/**
 * 年月选择面板
 * @attrs
 *  show-month {boolean} 是否显示月选择，默认false
 *  columns {number} 年份列数，默认4（多列网格）；1 为单列列表，用于日历的年月浮层
 *  min {string|number} 最小年月，可以是任何合法的年月字符串或年份数字
 *  value {string} 选中的日期，格式为 'yyyy-MM'，受控
 *  pattern {string} 值格式，默认'yyyy-MM'
 *  monthUnit {string} 月单位，默认''
 *  month {string|number} 月
 *  year {string|number} 年
 * @events
 *  change({value,type}) 日期变更时触发，type值 y/m
 *  dblclick({value,type}) 双击年份时触发
 * @slots
 * 
 *
 * @author holyhigh2
 */
@emits('change', 'dblclick')
@tag("ce-year-month-panel")
export class YearMonthPanel extends Virtualized(AppearanceElem) {
  //////////////////////////////////// props
  @prop showMonth = false
  @prop pattern = 'yyyy-MM'
  @prop monthUnit = ''
  @prop month = ''
  @prop year = ''
  /** 年份列数：4 为多列网格（日期选择器），1 为单列列表（日历的年月浮层） */
  @prop columns = COLUMN_SIZE

  @state vRowHeight = GRID_ROW_H
  @state vScrollHeight = 0
  @state selectedyear: number
  @state selectedMon: number
  //虚拟化
  @state vCachedRows = 0
  @query('ce-scroller', QueryCache.ONCE) scroller: Scroller
  @query('#vpillar') declare vPillar: HTMLElement
  @query('.ce-date-picker-year-container') container: HTMLElement

  maxRow = 5
  maxCol = 4
  /** 年份行数据，按当前列数分列；列数变化时清空重建 */
  __rows: number[][] = []
  /** 选中年的高亮样式表；mounted() 之前为 null（watch 可能先于 mounted 触发） */
  __updatableStyleSelectedyear: CSSStyleSheet | null = null
  //////////////////////////////////// styles
  @csscope(Csscope.INNER)
  static get css() {
    return [style, FADE_CSS];
  }
  get cssVars() {
    return {
      ympRowHeight: `${this.rowH}px`
    }
  }
  //////////////////////////////////// computed
  get colCount(): number {
    return Math.max(1, Number(this.columns) || COLUMN_SIZE)
  }
  get rowH(): number {
    return this.colCount === 1 ? LIST_ROW_H : GRID_ROW_H
  }
  get yearRows(): number[][] {
    if (this.__rows.length) return this.__rows
    const cols = this.colCount
    const rows: number[][] = []
    for (let y = MIN_YEAR; y <= MAX_YEAR; y += cols) {
      rows.push(range(y, Math.min(y + cols, MAX_YEAR + 1)))
    }
    return (this.__rows = rows)
  }
  /** 选中年的高亮规则：按 data-year 命中，避免给每个年份格加 selected 类 */
  __selectedYearCss(year = this.selectedyear): string {
    return `
      .ce-date-picker-year-cell[data-year="${year}"] .ce-date-picker-item{
        background: var(--ce-color-primary);
        color: var(--ce-color-on-primary);
      }
      `
  }
  /////////////////////////////////// watches
  @watch(['year', 'month'], { immediate: true })
  watchYearMonth(nv: string, ov: any, src: string) {
    if (isBlank(nv)) {
      nv = formatDate(Date.now(), 'yyyy-MM')
    }
    if (this.showMonth && src == 'month') {
      this.selectedMon = parseInt(nv)
    }
    if (src == 'year') {
      this.selectedyear = parseInt(nv)
    }
  }

  @watch('selectedyear')
  watchSelectedyear(nv: number) {
    // year 的 immediate watch 可能先于 mounted() 触发，此时样式表尚未创建
    this.__updatableStyleSelectedyear?.replaceSync(this.__selectedYearCss(nv))
  }

  @watch('columns')
  watchColumns() {
    this.__rows = []
    this.vRowHeight = this.rowH
    this.updateV(this.yearRows.length, this.renderRoot?.offsetHeight || 0)
    this.nextTick(() => this.__scrollToSelectedYear())
  }
  //////////////////////////////////// lifecycles
  connectedCallback(): void {
    super.connectedCallback()
    // 浮层首次打开时才把面板挂到 body，之前可能一直处于未挂载/0 高度状态；
    // 挂载后等布局完成再按真实高度同步一次虚拟行缓存
    this.__scheduleSizeSync()
  }
  mounted(): void {
    this.vRowHeight = this.rowH
    const roh = this.renderRoot?.offsetHeight || 0
    this.updateV(this.yearRows.length, roh)
    if (roh > 0) this.lastOH = roh
    this.__updatableStyleSelectedyear = this.insertStyleSheet(css`${this.__selectedYearCss()}`)
    // 面板会被浮层搬进自己的 shadow，容器未就绪时定位会落在 1970 那端
    this.nextTick(() => this.__ensurePositioned())
    this.__scheduleSizeSync()
  }
  render(): Template {
    return h`
    <section ${classes({ 'ce-year-month': true, 'is-single': this.colCount === 1 })} @resize.debounce:200="${this.onResize}">
      <ce-scroller wheel-step="80" .s-height="${this.vScrollHeight}" @scroll="${this.onScroll}" show-track="false">
        <div class="ce-date-picker-year-container" virtualized @mutate.child.debounce:100="${this.onListReady}" @click="${this.changeYear}" @dblclick="${this.onDblClick}">
          <div id="vpillar"></div>
          ${forEach(range(this.vCachedRows), (row, i) => i, (row, i) => h`
            <div class="ce-date-picker-v-wrapper" data-row-index="${i}">
              ${forEach(range(this.colCount), identity, (j) => h`
                  <div class="ce-date-picker-year-cell">
                    <div class="ce-date-picker-item"></div>
                  </div>
              `)}
            </div>
          `)}
        </div>
      </ce-scroller>
      ${ifTrue(this.showMonth, () => h`
        <ce-divider vertical style="margin-inline: var(--ce-spacing-xs)"></ce-divider>
        <ce-grid @click="${this.changeMonth}">
          ${forEach(range(1, this.maxRow), r => `m-r-${r}`, (r) => h`
            <ce-row>
              ${forEach(range(1, this.maxCol), c => `m-c-${c}`, (c) => h`
                <ce-col>
                  <div class="ce-date-picker-month-cell" ${classes({ "selected": this.selectedMon == ((r - 1) * 3 + c) })} data-month="${(r - 1) * 3 + c}">
                    <div class="ce-date-picker-item">${(r - 1) * 3 + c}${this.monthUnit}</div>
                  </div>
                </ce-col>
              `)}
            </ce-row>
          `)}
        </ce-grid>  
      `, { enter: "fade", leave: "fade" })}
    </section>
    `;
  }

  //////////////////////////////////// methods
  lastOH = 0
  __syncSizeRaf = 0
  __syncSizeTries = 0
  /**
   * 面板所在的浮层首次打开时才真正挂进 body（此前 0 高度），而 compelem 的
   * `@resize` 会跳过 ResizeObserver 对每个 target 的首次回调；若挂载时按 0 高度
   * 算出了 vCachedRows=6，之后高度稳定在 240 就再也不会收到 onResize，面板会
   * 永久只剩 6 行缓冲、只露出 2~3 个年份。
   * 因此在挂载/重新连接后主动等一帧布局，按真实高度补一次 updateV 并重新铺行。
   */
  __scheduleSizeSync(tries = 120) {
    if (typeof requestAnimationFrame !== 'function' || this.__syncSizeRaf) return
    this.__syncSizeTries = tries
    const tick = () => {
      this.__syncSizeRaf = 0
      if (this.isDestroyed) return
      if (!this.isMounted) {
        if (--this.__syncSizeTries > 0) this.__syncSizeRaf = requestAnimationFrame(tick)
        return
      }
      const roh = this.renderRoot?.offsetHeight || 0
      if (roh > 0) {
        this.__syncVisibleSize(roh)
        return
      }
      if (--this.__syncSizeTries > 0) this.__syncSizeRaf = requestAnimationFrame(tick)
    }
    this.__syncSizeRaf = requestAnimationFrame(tick)
  }
  __syncVisibleSize(roh: number) {
    const viewRows = Math.ceil(roh / this.vRowHeight)
    const cachedRows = viewRows + this.vBufferSize * 2
    if (this.vViewRows === viewRows && this.vCachedRows === cachedRows && this.lastOH === roh) return
    this.updateV(this.yearRows.length, roh)
    this.lastOH = roh
    this.nextTick(() => {
      if (!this.isMounted || this.isDestroyed || !this.container) return
      this.__ensurePositioned()
      this.__primeVisibleRows()
    })
  }
  onResize() {
    let roh = this.renderRoot?.offsetHeight!
    // 浮层收起（display:none）时高度为 0：不能把虚拟行缓存收缩到 0 高度对应的 6 行，
    // 否则再次打开时保留下来的少数行带着旧 transform，面板会只剩几行、其余空白。
    if (!roh || roh === this.lastOH) return

    this.updateV(this.yearRows.length, roh)
    this.lastOH = roh
  }
  onDblClick() {
    this.emit('dblclick', { value: this.value })
  }
  onListReady() {
    // 防抖回调可能晚于销毁到达：销毁后 isMounted 为 false、@query 的 container 读不到元素；
    // 离场动画的 freeze 窗口里 isMounted 仍为 true，靠 isDestroyed 挡掉
    if (!this.isMounted || this.isDestroyed || !this.container) return;

    // 首次打开先定位到选中年份，再按新位置铺行，否则首帧会整屏空白
    this.__ensurePositioned()
    this.__primeVisibleRows()
  }
  __primeVisibleRows(forcedTop?: number) {
    if (!this.container) return
    this.vList = Array.from(this.container.querySelectorAll('.ce-date-picker-v-wrapper'))

    // 滑块还没量到尺寸时 scroller.y 恒为 0，此时退回定位目标位移，
    // 否则 mutate 回调会把刚铺好的行又拉回 1970 那端
    const base = forcedTop ?? (this.scroller?.y || this.__targetTop)
    const rowH = this.vRowHeight + this.vRowGap
    let firstRowNoInView = rowH > 0 ? Math.floor(base / rowH) : 0

    let rowIndexAry: number[] = []
    this.vList.forEach((row, i) => {
      let rowIndex = firstRowNoInView + i

      row.style.transform = `translateY(${rowIndex * this.vRowHeight}px)`
      row.dataset.rowIndex = rowIndex + ''

      rowIndexAry.push(rowIndex)
    })
    this.__fillCells(this.vList, rowIndexAry)
  }
  __positioned = false
  /** 目标滚动位移：滑块尺寸未就绪时作为铺行基准，滚动成功后清空 */
  __targetTop = 0
  __ensurePositioned() {
    if (this.__positioned) return
    this.__positioned = true
    this.__scrollToSelectedYear()
  }
  __scrollToSelectedYear() {
    const year = this.selectedyear
    if (!year) return

    const rowIndex = Math.floor((year - MIN_YEAR) / this.colCount)
    const windowHeight = this.renderRoot?.offsetHeight ?? 0
    const maxTop = Math.max(this.vScrollHeight - windowHeight, 0)
    // 选中年尽量落在可视区中部（上下都留出相邻年份），而不是贴着顶边；
    // 窗口还没量到高度时不做偏移，按行边界对齐即可
    const center = windowHeight > this.vRowHeight ? (windowHeight - this.vRowHeight) / 2 : 0
    // 顶边对齐到行边界，保证面板内始终是完整的行
    const aligned = Math.round((rowIndex * this.vRowHeight - center) / this.vRowHeight) * this.vRowHeight
    const top = Math.min(Math.max(aligned, 0), maxTop)

    // 先按目标位移铺一次行：面板刚被搬进浮层时滑块尺寸还没量到，
    // 等 rAF 循环的这几帧里先别停在 1970 那端
    this.__targetTop = top
    this.__primeVisibleRows(top)

    // scroller 的滑块尺寸在布局完成后才有值，未就绪时顺延几帧再定位
    const tryScroll = (retry: number) => {
      if (!this.isMounted || this.isDestroyed) return
      if (this.scroller && this.scroller.thumbVHeight > 0) {
        this.scroller.scrollYTo(top)
        this.__targetTop = 0
        this.__primeVisibleRows()
      } else if (retry > 0) {
        requestAnimationFrame(() => tryScroll(retry - 1))
      } else {
        // 面板在浮层里可能一直量不到滑块尺寸：按目标位移直接铺行，
        // 避免整屏停在 1970 那端（同 jsdom 之类无布局环境）
        this.__primeVisibleRows(top)
      }
    }
    tryScroll(60)
  }
  @debounced(50)
  __fillCells(rows: HTMLElement[], rowIndexs: number[]) {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r]
      const rowIndex = rowIndexs[r]
      this._fillRow(row, rowIndex)
    }
  }
  _fillRow(rowEl: HTMLElement, rowIndex: number) {
    const rowData = this.yearRows[rowIndex]
    if (!rowData) return
    const cells = rowEl.querySelectorAll('.ce-date-picker-year-cell .ce-date-picker-item')!
    for (let i = 0; i < rowData.length; i++) {
      const cell = cells[i]
      if (!cell) break
      let year = rowData[i] + ''
      cell.textContent = year
      cell.parentElement?.setAttribute('data-year', year)
    }
  }
  changeYear(ev: MouseEvent) {
    let t = ev.target as HTMLElement
    t = t.closest('.ce-date-picker-year-cell')!
    if (!t) return
    this.selectedyear = parseInt(t.dataset.year!)

    let year = this.selectedyear
    let mon = this.selectedMon
    let value = this.showMonth ? formatDate(year + '-' + mon, this.pattern) : year + ''
    this.emit('change', { value: value, type: 'y' })
  }
  changeMonth(ev: Record<string, any>) {
    let t = ev.target as HTMLElement
    t = t.closest('.ce-date-picker-month-cell')!
    if (!t) return
    this.selectedMon = parseInt(t.dataset.month!)

    let year = this.selectedyear
    let mon = this.selectedMon
    let value = this.showMonth ? formatDate(year + '-' + mon, this.pattern) : year + ''
    this.emit('change', { value: value, type: 'm' })
  }
  __lastYTo = -1
  onScroll(obj: Record<string, any>) {
    let { to, direction, edge, preventDefault } = obj

    if (direction === 'v') {
      if (to === this.__lastYTo) return;

      this.__lastYTo = to;
      this.scrollV(to, (rowEl, rowIndex) => {
        if (rowIndex < 0 || rowIndex >= this.yearRows.length) return;
        rowEl.firstElementChild?.setAttribute('data-row-index', rowIndex + '')

        //填充行数据
        this._fillRow(rowEl, rowIndex)
      })
    }
  }
}
