import { classes, computed, csscope, Csscope, emits, forEach, h, ifTrue, prop, query, state, tag, watch, type Template } from "compelem";
import { formatDate, identity, isBlank } from "myfx";
import { AppearanceElem } from "../../../base/Appearance";
import { ChevronLeft } from "../../../icons/defs/ChevronLeft";
import { ChevronRight } from "../../../icons/defs/ChevronRight";
import { Overlay } from "../../overlays/overlay/Overlay";
// 年月面板在本组件的模板里以标签形式渲染，导入以登记标签
import "../../picker/datepicker/YearMonthPanel";
import style from "./style.scss?tmpl";

export interface CalendarDay {
  date: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  disabled: boolean;
}

export interface CalendarEvent {
  id: string | number;
  startDate: string;
  endDate?: string;
  label: string;
  color?: string;
  background?: string;
  /** 实心模式：以 color 为底色、onColor 为字色；缺省时沿用淡底深字 */
  solid?: boolean;
  onColor?: string;
  data?: any;
}

function parseDate(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const matched = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(value || "");
  if (!matched) return null;
  const date = new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3] || 1));
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date: Date): string {
  return formatDate(date, "yyyy-MM-dd");
}

/**
 * 月历
 * @attrs
 *  value {string} 选中日期，格式 yyyy-MM-dd
 *  month {string} 显示月份，格式 yyyy-MM；为空时组件内部维护月份
 *  days {array} 周一至周日的标题，默认一/二/三/四/五/六/日
 *  today {string|Date} 今天，默认当前日期
 *  min {string} 最小日期 yyyy-MM-dd
 *  max {string} 最大日期 yyyy-MM-dd
 *  show-adjacent {boolean} 是否显示相邻月份日期，默认true
 *  events {array} 日程事件，按开始/结束日期跨日连续显示
 *  max-events {number} 每个日期最多占用的行数（含 +N 入口），默认3
 *  scrollable {boolean} 事件区在格内滚动，不折叠 +N，默认false
 *  点击头部年月可打开年月面板快速跳转（复用 ce-year-month-panel）
 * @cssvars
 *  --ce-calendar-cell-height 日期格高度，默认7rem
 *  --ce-calendar-cell-padding 日期格内边距，默认0.25rem；跨日色条的出血量以此为基数
 *  --ce-calendar-event-height 事件条高度，默认1.375rem
 *  --ce-calendar-event-padding 事件条内边距，默认0 6px
 *  --ce-calendar-event-radius 事件条圆角，默认3px
 *  --ce-calendar-event-gap 事件条间距，默认3px
 * @events
 *  change({value,date,day}) 选中日期变更
 *  dayclick({value,date,day}) 点击日期
 *  monthchange({value}) 月份变更
 *  eventclick({event,date,day}) 点击日程事件
 *  daymore({day,events}) 点击日期内的更多事件
 * @slots
 *  header 自定义头部内容
 * @parts
 *  day 日期单元格
 *  day-number 日期数字
 *  day-content 日期内容区域
 */
@emits("change", "update:value", "dayclick", "monthchange", "update:month", "eventclick", "daymore")
@tag("ce-calendar")
export class Calendar extends AppearanceElem {
  @prop({ type: String, model: true }) value = "";
  @prop({ type: String }) month = "";
  @prop({ type: Array }) days = ["一", "二", "三", "四", "五", "六", "日"];
  @prop({ type: [Date, String] }) today: Date | string = new Date();
  @prop({ type: String }) min = "";
  @prop({ type: String }) max = "";
  @prop({ type: Array }) events: CalendarEvent[] = [];
  @prop({ type: Number }) maxEvents = 3;
  @prop showAdjacent = true;
  /** 事件区改为格内滚动；默认 false，溢出折成 +N */
  @prop({ type: Boolean }) scrollable = false;

  @state currentMonth = "";
  @state focusedDate = "";
  @state selectedYear = "";
  @state selectedMonth = "";
  /** 年月面板是否打开，供头部按钮表达展开态 */
  @state ymOpen = false;

  @query(".ce-calendar-ym-panel") ymPanel: Overlay;
  /** 面板最近一次由指针手势关闭的时刻：同一次点击里已收起，click 不再重开 */
  private __ymClosedAt = 0;

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  propsReady(props: Record<string, any>): void {
    super.propsReady(props);
    const initial = parseDate(props.month || props.value) || new Date();
    this.currentMonth = formatDate(initial, "yyyy-MM");
    this.focusedDate = dateKey(initial);
  }

  @watch("month")
  watchMonth(value: string) {
    const parsed = parseDate(value);
    if (!parsed) return;
    const month = formatDate(parsed, "yyyy-MM");
    this.currentMonth = month;
    if (!this.focusedDate.startsWith(month)) this.focusedDate = `${month}-01`;
  }

  @watch("value")
  watchValue(value: string) {
    const parsed = parseDate(value);
    if (parsed) this.focusedDate = dateKey(parsed);
  }

  @computed
  get viewDate(): Date {
    return parseDate(this.month || this.currentMonth) || new Date();
  }

  @computed
  get cells(): CalendarDay[] {
    const view = this.viewDate;
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - mondayOffset);
    const today = dateKey(parseDate(this.today) || new Date());
    const month = formatDate(view, "yyyy-MM");

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const key = dateKey(date);
      return {
        date: key,
        day: date.getDate(),
        inMonth: key.startsWith(month),
        isToday: key === today,
        disabled: !!((this.min && key < this.min) || (this.max && key > this.max)),
      };
    });
  }

  @computed
  get focusDate(): string {
    return this.cells.some(day => day.date === this.focusedDate) ? this.focusedDate : this.cells.find(day => day.inMonth)?.date || "";
  }

  eventsOn(date: string): CalendarEvent[] {
    return this.events.filter((event) => this.isOn(event, date));
  }

  /** 事件在给定日期是否占位（含首尾） */
  isOn(event: CalendarEvent, date: string): boolean {
    return event.startDate <= date && (event.endDate || event.startDate) >= date;
  }

  /** 单日可渲染的事件条数：溢出时让出一行给 +N，避免最后一条被挤进裁剪区 */
  limitOf(count: number): number {
    if (this.scrollable) return count;
    return count > this.maxEvents ? Math.max(1, this.maxEvents - 1) : count;
  }

  /**
   * 每个自然周的事件泳道。
   * 多日事件必须在一周内占同一条泳道：若按「每天各自排前 N 条」渲染，某个事件结束日
   * 之后，后面的长事件会整体上移一行，相邻两格的同一条任务条就落到不同行，看起来像
   * 「左边还有任务、右边接不上」的断裂色条。这里按周统一分配泳道，跨日段始终同行。
   */
  @computed
  get weekLanes(): Map<string | number, number>[] {
    return Array.from({ length: 6 }, (_, weekIndex) => {
      const week = this.cells.slice(weekIndex * 7, weekIndex * 7 + 7);
      const entries: { event: CalendarEvent; start: number; end: number; order: number }[] = [];
      this.events.forEach((event, order) => {
        const endDate = event.endDate || event.startDate;
        let start = -1;
        let end = -1;
        week.forEach((day, index) => {
          if (event.startDate <= day.date && endDate >= day.date) {
            if (start < 0) start = index;
            end = index;
          }
        });
        if (start >= 0) entries.push({ event, start, end, order });
      });
      // 同一起点：更长的先占泳道；再按传入顺序，保证渲染稳定
      entries.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start) || a.order - b.order);
      const laneEnds: number[] = [];
      const lanes = new Map<string | number, number>();
      for (const entry of entries) {
        let lane = laneEnds.findIndex((end) => end < entry.start);
        if (lane < 0) lane = laneEnds.length;
        laneEnds[lane] = entry.end;
        lanes.set(entry.event.id, lane);
      }
      return lanes;
    });
  }

  /** 当天事件按泳道顺序排列（仅保留本周已分配泳道的事件） */
  laneOrderedOn(date: string, lanes: Map<string | number, number>): CalendarEvent[] {
    return this.eventsOn(date)
      .filter((event) => lanes.has(event.id))
      .sort((a, b) => (lanes.get(a.id) ?? 0) - (lanes.get(b.id) ?? 0));
  }

  /** 按泳道布局判断事件在指定日期是否真的渲染出来（跨日出血拼接以此为准） */
  isRenderedOn(event: CalendarEvent, date: string): boolean {
    const index = this.cells.findIndex((cell) => cell.date === date);
    if (index < 0) return false;
    const lanes = this.weekLanes[Math.floor(index / 7)];
    if (!lanes?.has(event.id)) return false;
    const list = this.laneOrderedOn(date, lanes);
    return list.slice(0, this.limitOf(list.length)).some((item) => item.id === event.id);
  }

  /** 当天该事件上方空出的泳道行数，用来撑出等高占位，避免跨日段上下错位 */
  laneGapOn(date: string, event: CalendarEvent): number {
    const index = this.cells.findIndex((cell) => cell.date === date);
    const lanes = this.weekLanes[Math.floor(index / 7)];
    const lane = lanes?.get(event.id);
    if (!lanes || lane == null) return 0;
    const list = this.laneOrderedOn(date, lanes);
    const visible = list.slice(0, this.limitOf(list.length));
    return lane - visible.filter((item) => (lanes.get(item.id) ?? 0) < lane).length;
  }

  /** 渲染一条事件；上方空泳道由 margin-top 撑出等高占位 */
  renderEvent(event: CalendarEvent, day: CalendarDay, prevDate?: string, nextDate?: string): Template {
    const start = event.startDate === day.date;
    const end = (event.endDate || event.startDate) === day.date;
    // 同一事件在相邻单元格是否也渲染出来：决定该段左侧/右侧是否需要出血拼接
    const linkedLeft = !start && !!prevDate && this.isRenderedOn(event, prevDate);
    const linkedRight = !end && !!nextDate && this.isRenderedOn(event, nextDate);
    // 连续段只在最左一段显示标题；跨周时每个自然周段的首格也显示
    const showLabel = !linkedLeft;
    const range = `${event.startDate} - ${event.endDate || event.startDate}`;
    const title = `${event.label}｜${range}`;
    const ariaLabel = `${event.label}，${event.startDate}至${event.endDate || event.startDate}`;
    const color = event.color || "var(--ce-color-primary)";
    const gap = this.laneGapOn(day.date, event);
    const eventStyle = (event.solid
      ? `--ce-calendar-event-color:${event.onColor || "var(--ce-color-on-primary)"};--ce-calendar-event-bg:${color}`
      : `--ce-calendar-event-color:${color};--ce-calendar-event-bg:${event.background || "rgb(var(--ce-color-primary-rgb) / .1)"}`) +
      (gap > 0 ? `;--ce-calendar-lane-gap:${gap}` : "");
    const segClass = [
      "ce-calendar-event",
      start ? "is-start" : "",
      end ? "is-end" : "",
      linkedLeft ? "is-linked-left" : "",
      linkedRight ? "is-linked-right" : "",
    ].filter(Boolean).join(" ");
    return h`<ce-button
      class="${segClass}"
      appearance="flat"
      size="xs"
      part="event"
      title="${title}"
      aria-label="${ariaLabel}"
      style="${eventStyle}"
      @click.stop="${(clickEvent: MouseEvent) => this.onEventClick(clickEvent, event)}"
    ><span class="ce-calendar-event-label">${showLabel ? event.label : ""}</span></ce-button>`;
  }

  render(): Template {
    const weeks = Array.from({ length: 6 }, (_, index) => this.cells.slice(index * 7, index * 7 + 7));
    return h`
      <section class="ce-calendar" role="grid" aria-label="${formatDate(this.viewDate, "yyyy年MM月")}">
        <header class="ce-calendar-head" part="header">
          <div class="ce-calendar-title">
            <ce-button appearance="subtle" size="sm" .icon="${ChevronLeft}" aria-label="上个月" @click="${this.prevMonth}"></ce-button>
            <ce-button class="ce-calendar-title-btn" appearance="subtle" size="sm" aria-label="选择年月" aria-haspopup="dialog" aria-expanded="${this.ymOpen}" @click="${this.onOpenYMPane}">${formatDate(this.viewDate, "yyyy年MM月")}</ce-button>
            <ce-button appearance="subtle" size="sm" .icon="${ChevronRight}" aria-label="下个月" @click="${this.nextMonth}"></ce-button>
          </div>
          <slot name="header"></slot>
        </header>
        <div class="ce-calendar-weekdays" role="row">
          ${forEach(this.days, identity, (day, index) => h`<div class="ce-calendar-weekday ${index > 4 ? "is-weekend" : ""}" role="columnheader">${day}</div>`)}
        </div>
        <div class="ce-calendar-body">
          ${forEach(weeks, (week, index) => index, week => h`
            <div class="ce-calendar-week" role="row">
              ${forEach(week, (day) => day.date, (day) => this.renderCell(day))}
            </div>
          `)}
        </div>
        <ce-overlay surface placement="bottom-start" auto-active close-on-click opacity="0.25" class="ce-calendar-ym-panel" @close="${this.onYMPanelClose}">
          <ce-card class="ce-calendar-ym-card" style="padding: var(--ce-spacing-sm);">
            <ce-year-month-panel .year="${this.selectedYear}" .month="${this.selectedMonth}" columns="1" show-month @change="${this.onYearMonthChange}" @dblclick="${this.closeYMPanel}"></ce-year-month-panel>
          </ce-card>
        </ce-overlay>
      </section>
    `;
  }

  /** 单个日期格：按可用行数收纳事件，溢出折成 +N 入口 */
  renderCell(day: CalendarDay): Template {
    // 相邻格按整月格列表的行内位置取，跨行即为无邻格
    const index = this.cells.findIndex((cell) => cell.date === day.date);
    const col = index % 7;
    const prevDate = col > 0 ? this.cells[index - 1]?.date : "";
    const nextDate = col < 6 ? this.cells[index + 1]?.date : "";
    const dayEvents = this.eventsOn(day.date);
    // 按本週泳道排序后按单日上限截断：泳道保证跨日事件同行，截断保证每天尽量多显示
    const lanes = this.weekLanes[Math.floor(index / 7)];
    const ordered = this.laneOrderedOn(day.date, lanes);
    const rows = ordered.slice(0, this.limitOf(ordered.length));
    const more = ordered.length - rows.length;
    return h`
      <div
        class="ce-calendar-cell"
        ${classes({ "is-outside": !day.inMonth, "is-hidden": !this.showAdjacent && !day.inMonth, "is-today": day.isToday, "is-selected": day.date === this.value, "is-disabled": day.disabled })}
        part="day"
        role="gridcell"
        date="${day.date}"
        aria-label="${day.date}"
        aria-selected="${day.date === this.value}"
        aria-disabled="${day.disabled || this.disabled}"
        tabindex="${day.date === this.focusDate ? 0 : -1}"
        @click="${(event: MouseEvent) => this.onCellClick(event)}"
        @keydown="${(event: KeyboardEvent) => this.onCellKeydown(event)}"
      >
        <span class="ce-calendar-day-number" part="day-number">${day.day}</span>
        <div class="ce-calendar-day-content${this.scrollable ? " is-scrollable" : ""}" part="day-content">
          ${forEach(rows, (event) => event.id, (event) => this.renderEvent(event, day, prevDate, nextDate))}
          ${ifTrue(more > 0, () => h`<ce-button class="ce-calendar-more" size="xs" appearance="text" title="查看当天全部 ${dayEvents.length} 项任务" aria-label="查看当天全部 ${dayEvents.length} 项任务" @click.stop="${(event: MouseEvent) => this.onDayMore(event)}">+${more}</ce-button>`)}
        </div>
      </div>
    `;
  }

  private dayFromTarget(target: Element): CalendarDay | undefined {
    const date = target.closest(".ce-calendar-cell")?.getAttribute("date");
    return this.cells.find(day => day.date === date);
  }

  onCellClick(event: MouseEvent) {
    // compelem 0.30-beta.17 起事件在 shadowRoot 上委托，currentTarget 是 shadowRoot
    // 而非绑定元素；改用 target 向上找所属单元格
    if ((event.target as Element).closest(".ce-calendar-event, .ce-calendar-more")) return;
    const cell = (event.target as Element).closest(".ce-calendar-cell");
    const day = cell ? this.dayFromTarget(cell) : undefined;
    if (day) this.onDayClick(day);
  }

  onEventClick(event: MouseEvent, calendarEvent: CalendarEvent) {
    const cell = (event.target as Element).closest(".ce-calendar-cell") as Element | null;
    const day = cell ? this.dayFromTarget(cell) : undefined;
    if (day) this.emit("eventclick", { event: calendarEvent, date: day.date, day });
  }

  onDayMore(event: MouseEvent) {
    const cell = (event.target as Element).closest(".ce-calendar-cell") as Element | null;
    const day = cell ? this.dayFromTarget(cell) : undefined;
    if (day) this.emit("daymore", { day, events: this.eventsOn(day.date) });
  }

  onDayClick(day: CalendarDay) {
    this.focusedDate = day.date;
    if (day.disabled || this.disabled || this.readonly) return;
    if (this.value !== day.date) {
      this.value = day.date;
      this.emit("change", { value: day.date, date: day.date, day });
    }
    this.emit("dayclick", { value: day.date, date: day.date, day });
  }

  onCellKeydown(event: KeyboardEvent) {
    // 委托后 currentTarget 是 shadowRoot；只处理落在单元格本体的按键（忽略子元素冒泡）
    const cellEl = event.target as Element;
    if (!cellEl.classList?.contains("ce-calendar-cell") || this.disabled || this.readonly) return;
    const day = this.dayFromTarget(cellEl);
    if (!day) return;
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.onDayClick(day);
      return;
    }
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const target = new Date(parseDate(day.date)!);
    target.setDate(target.getDate() + offset);
    const key = dateKey(target);
    const next = this.cells.find(cell => cell.date === key && !cell.disabled);
    if (!next) return;
    this.focusedDate = next.date;
    if (!next.inMonth) this.navigate(next.date.slice(0, 7));
    this.nextTick(() => this.renderRoot?.querySelector<HTMLElement>(`[date="${this.focusedDate}"]`)?.focus());
  }

  onOpenYMPane(event: any) {
    // 面板刚被 close-on-click 收起时（200ms 内）的再次点击只收起，不重开
    if (Date.now() - this.__ymClosedAt < 200) {
      this.__ymClosedAt = 0
      return
    }
    const view = this.viewDate;
    this.selectedYear = String(view.getFullYear());
    this.selectedMonth = String(view.getMonth() + 1);
    this.ymOpen = true;
    this.ymPanel?.openBy(event?.target as HTMLElement);
  }

  /** 面板关闭：复位展开态；由指针关闭的记下时刻，交给 onOpenYMPane 判切换 */
  onYMPanelClose(obj: Record<string, any>) {
    this.ymOpen = false;
    if (obj?.from) this.__ymClosedAt = Date.now();
  }

  onYearMonthChange(obj: { value?: string; type?: string }) {
    const pair = String(obj?.value || "").split("-");
    const year = parseInt(pair[0], 10);
    if (!year) return;
    const month = pair[1] ? parseInt(pair[1], 10) : (parseInt(this.selectedMonth, 10) || 1);
    this.selectedYear = String(year);
    this.selectedMonth = String(month);
    // 选年也要按当前月份跳转，保证日历日期立刻跟着年变化；面板保持打开继续选月
    const target = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
    this.navigate(target);
    if (obj?.type === "m") {
      this.ymPanel?.close();
    }
  }

  closeYMPanel() {
    this.ymPanel?.close();
  }

  prevMonth() {
    this.navigate(formatDate(new Date(this.viewDate.getFullYear(), this.viewDate.getMonth() - 1, 1), "yyyy-MM"));
  }

  nextMonth() {
    this.navigate(formatDate(new Date(this.viewDate.getFullYear(), this.viewDate.getMonth() + 1, 1), "yyyy-MM"));
  }

  navigate(month: string) {
    if (isBlank(this.month)) this.currentMonth = month;
    this.emit("update:month", { value: month });
    this.emit("monthchange", { value: month });
  }
}
