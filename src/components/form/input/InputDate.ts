import { bind, computed, createRef, csscope, Csscope, emits, h, ifTrue, model, prop, query, show, state, tag, Template, watch } from "compelem";
import { addTime, compareDate, formatDate, isBlank, isEmpty, merge } from "myfx";

import appearanceStyle from "../../../base/appearance.scss?tmpl";
import { ControlBox } from "../../../base/ControlBox";
import { Calendar } from "../../../icons/defs/Calendar";
import { IInputRange } from "../../../interfaces/IInputRange";
import { Overlay } from "../../overlays/overlay/Overlay";
import { formStyleSheet } from "../styleSheets";
import { Input } from "./Input";
import { inputStyleSheet } from "./styleSheets";
enum DateInputType {
  Date = 'date',
  DateTime = 'datetime',
  Year = 'year',
  Month = 'month',
  Week = 'week'
}
/**
 * 把 `yyyy-Www` 解析成该周周一的 `yyyy-MM-dd`，与 dateToWeek 互为逆运算。
 * 周编号采用 ISO 规则（第 1 周含 1 月 4 日）。
 *
 * @param value 周字符串，非法时返回空串
 */
function weekToDate(value: string): string {
  const matched = /^(\d{4})-W(\d{1,2})$/.exec((value ?? '').trim())
  if (!matched) return ''
  const year = parseInt(matched[1])
  const week = parseInt(matched[2])
  const jan4 = new Date(year, 0, 4)
  const week1Monday = addTime(jan4, -((jan4.getDay() + 6) % 7), 'd')
  return formatDate(addTime(week1Monday, (week - 1) * 7, 'd'), 'yyyy-MM-dd')
}
/**
 * 把日期格式化成 ISO 周 `yyyy-Www`。
 *
 * 年与周都取自该周周一：跨年周（如 2027-01-01 属于 2026 年第 53 周）才能与 weekToDate 对齐。
 */
function dateToWeek(value: string): string {
  const day = formatDate(value, 'yyyy/MM/dd')
  if (!day) return ''
  const date = new Date(day)
  const monday = addTime(date, -((date.getDay() + 6) % 7), 'd')
  return formatDate(monday, 'yyyy') + '-W' + formatDate(monday, 'WW')
}
/**
 * 日期输入框
 * @attrs
 *  type {string} year/month/date/datetime，默认date
 *  min {string} 最小值
 *  max {string} 最大值
 *  clearable {boolean} 支持清除，默认false
 *  pattern {string} 日期显示格式，默认yyyy/MM/dd
 *  hide-seconds {boolean} 当type是datetime是，是否隐藏秒设置，默认false
 *  value {string} 日期值，受控
 *  noIcon {boolean} 是否隐藏图标
 * @models
 *  value 默认绑定属性，input事件触发变更
 * @slots
 *  prepend
 *  append
 * @events
 *  focus
 *  blur
 *  input
 *  clear
 *
 * @author holyhigh2
 */
@emits('update:value', 'focus', 'clear', 'change', 'input')
@tag("ce-input-date")
export class InputDate extends ControlBox implements IInputRange {
  @query('ce-input')
  input: Input;

  __lastValue = ''
  //////////////////////////////////// props
  @prop type = 'date';
  @prop({ type: String }) min: string;
  @prop({ type: String }) max: string;
  @prop inside = true;
  @prop pattern = 'yyyy/MM/dd'
  @prop noIcon = false
  @prop hideSeconds = false;

  @prop({ type: String, model: true }) value = ''

  @state __innerValue: string = '';
  @state inputMask = ''
  @state inputBlocks = ''
  @state firstPopup = false
  @state selectedDate = ''
  @state selectedTime = ''

  datePane = createRef<HTMLElement>()
  @query('.ce-input-date-panel') datePanel: Overlay

  @csscope(Csscope.GLOBAL)
  static get globalCss() {
    return appearanceStyle;
  }
  @csscope(Csscope.INNER)
  static get css() {
    return [formStyleSheet, inputStyleSheet];
  }

  /////////////////////////////////// watches
  @watch('value', { immediate: true })
  watchValue(nv: string) {
    let v = nv ?? ''
    // 外部清空（点清除 X / 父级置空）是权威空态：同步清掉面板选中态，
    // 不能只清显示值——残留的 selectedDate/selectedTime 会经 watchHM→__setValue
    // 把旧日期重新写回 value，导致清空失效。
    if (isBlank(v)) {
      this.__innerValue = ''
      this.__lastValue = ''
      this.selectedDate = ''
      this.selectedTime = ''
      return
    }
    // week 的值是 yyyy-Www，myfx 解析不了，直接原样显示；回填 selectedDate 让面板定位到该周
    if (this.type === DateInputType.Week) {
      this.__innerValue = v
      this.__lastValue = v
      const weekDate = weekToDate(v)
      if (weekDate) this.selectedDate = weekDate
      return
    }
    // 仅 datetime 类型需要带时间；其余类型按 typePattern 显示，
    // 否则 year/month 会被补成完整日期
    const fmt = this.type === DateInputType.DateTime
      ? this.pattern + ' ' + (this.hideSeconds ? 'HH:mm' : 'HH:mm:ss')
      : this.typePattern
    this.__innerValue = formatDate(v, fmt)
    // 外部值就是"已提交值"：失焦 / 重复选同一天时据此判断是否真的有变化
    this.__lastValue = this.__innerValue
    // 面板选中态与外部值同源（须在 selectedTime 赋值之前）：否则残留的旧 selectedDate
    // 会在 selectedTime 变化触发 watchHM→__setValue 时把值重组回旧日期。
    this.selectedDate = formatDate(v, this.typePattern)
    if (this.type === DateInputType.DateTime) {
      this.selectedTime = formatDate(v, (this.hideSeconds ? 'HH:mm' : 'HH:mm:ss'))
    }
  }
  @watch('type', { immediate: true })
  watchType(nv: string) {
    switch (nv) {
      case DateInputType.Date:
        this.inputMask = '0000/00/00'
        this.inputBlocks = '{1970,2100},{1,12},{1,31}'
        break;
      case DateInputType.DateTime:
        this.inputMask = '0000/00/00 00:00' + (this.hideSeconds ? '' : ':00')
        this.inputBlocks = '{1970,2100},{1,12},{1,31},{0,23},{0,59}' + (this.hideSeconds ? '' : ',{0,59}')
        break;
      case DateInputType.Year:
        this.inputMask = '0000'
        this.inputBlocks = '{1970,2100}'
        break;
      case DateInputType.Month:
        this.inputMask = '0000/00'
        this.inputBlocks = '{1970,2100},{1,12}'
        break;
      case DateInputType.Week:
        this.inputMask = ''
        break;
    }
    // type 可能晚于 value 就绪：按新类型重新格式一次显示值，否则会留在上一次类型的格式里
    this.watchValue(this.value)
  }
  @watch('selectedTime')
  watchHM(nv: string) {
    // 只有面板内已选日期后的时间变更才回写值：
    // 空值或未选日期（如外部清空把 selectedTime 置空）不能触发 __setValue，
    // 否则会用 New Date() 兜底或残留 selectedDate 把旧值写回来。
    if (isBlank(nv) || isBlank(this.selectedDate)) return
    this.__setValue()
  }
  @watch(['min', 'max'], { immediate: true })
  watchMinMax() {
    this.nextTick(() => {
      if (compareDate(this.min, this.__innerValue) > 0) {
        this.__innerValue = this.min
      }
      if (compareDate(this.max, this.__innerValue) < 0) {
        this.__innerValue = this.max
      }
    })
  }

  @computed
  get timePattern() {
    return this.hideSeconds ? 'HH:mm' : 'HH:mm:ss'
  }
  /** 当前 type 对应的显示格式；datetime 的时间部分与 week 的周格式单独处理 */
  get typePattern() {
    switch (this.type) {
      case DateInputType.Year: return 'yyyy'
      case DateInputType.Month: return 'yyyy/MM'
      default: return this.pattern
    }
  }
  //////////////////////////////////// lifecycles
  constructor() {
    super();
  }

  render(): Template {
    return h`
      <ce-input-mask border="${this.border}" align="${this.align}" class="ce-input-date" part="input" .mask="${this.inputMask}" .blocks="${this.inputBlocks}" placeholder-char="-" 
      .clearable="${this.clearable}" .required="${this.required}" .label="${this.label}" .placeholder="${this.placeholder}"
      inside="${this.inside}"
      ?readonly="${this.readonly}" ?disabled="${this.disabled}" style="--ce-disabled-opacity: 1" .error="${this.error}" 
      @focus="${this.onFocus}" @blur="${this.onBlur}" @clear="${this.onClear}" 
      .error-message="${this.errorMessage}" .hint="${this.hint}" .hide-hint="${this.hideHint}"
      .value="${this.__innerValue}" ${bind(merge({
      appearance: this.appearance,
      density: this.effectiveDensity,
      color: this.color,
      size: this.size,
      round: this.round,
      loading: this.loading,
      label: this.label
    }, this.attrs))} >
        <div slot="append" >
          ${ifTrue(isEmpty(this.slots.append) && !this.noIcon, () => h`<ce-icon class="ce-input-calendar" ${show(this.showAppendIcon(this.__innerValue))} .svg="${Calendar}" @click="${this.openDatePanel}"></ce-icon>`)}
          <slot name="append"></slot>
        </div>
      </ce-input-mask>
      
      <ce-overlay surface placement="bottom-end" auto-active close-on-click opacity="0.25" class="ce-input-date-panel" @close="${this.onClose}">
        <div>
          ${ifTrue(this.firstPopup, () => h`
          <ce-card class="ce-input-time-card" style="padding: var(--ce-spacing-sm);" ref="${this.datePane}" >
              <div style="display: flex;position: relative;column-gap: var(--ce-space-4);height: 100%;">
                <ce-date-picker @change="${this.onChange}" .min="${this.min}" .max="${this.max}" pattern="yyyy/MM/dd" type="${this.type}" month-unit="月" ${model(this.selectedDate)}>
                  ${ifTrue(this.type === 'datetime', () => h`
                    <ce-input-time slot="header" hide-seconds="${this.hideSeconds}" ${model(this.selectedTime)}></ce-input-time>  
                  `)}
                </ce-date-picker>
              </div>
              ${ifTrue(this.type == DateInputType.DateTime, () => h`
                <ce-divider></ce-divider>
                <footer slot="actions" style="padding-top: var(--ce-space-1);gap: var(--ce-space-4);display: flex;justify-content: flex-end;align-items: center;">
                  <ce-button appearance="subtle" @click="${this.selectNow}">此刻</ce-button>
                  <ce-button appearance="outlined" color="info" @click="${this.closePanel}">确定</ce-button>
                </footer>
              `)}
            </ce-card>
        `)}
        </div>
      </ce-overlay>
    `;
  }

  //////////////////////////////////// methods
  selectNow() {
    let date = new Date()
    this.selectedDate = formatDate(date, this.pattern)
    this.selectedTime = formatDate(date, this.timePattern)
  }
  setSmallerValue(v: any): void {
    if (isBlank(this.value)) return

    let type = 'd'
    switch (this.type) {
      case DateInputType.Date:
        break;
      case DateInputType.DateTime:
        type = 'm'
        break;
      case DateInputType.Year:
        type = 'y'
        break;
      case DateInputType.Month:
        type = 'M'
        break;
      case DateInputType.Week:
        break;
    }
    this.nextTick(() => {
      if (this.value && compareDate(this.value, v, type) > 0) {
        this.value = formatDate(addTime(v, -1, 'd'), this.type == DateInputType.Date ? this.pattern : (this.pattern + ' ' + this.timePattern))
        if (compareDate(this.value, this.min, type) < 0) {
          this.value = this.min
        }
        let pair = this.value.split(' ')
        this.selectedDate = pair[0]
        if (this.type === DateInputType.DateTime) {
          pair = pair[1].split(':')
        }
      }
    })
  }
  setBiggerValue(v: any): void {
    if (isBlank(this.value)) return

    let type = 'd'
    switch (this.type) {
      case DateInputType.Date:
        break;
      case DateInputType.DateTime:
        type = 'm'
        break;
      case DateInputType.Year:
        type = 'y'
        break;
      case DateInputType.Month:
        type = 'M'
        break;
      case DateInputType.Week:
        break;
    }
    this.nextTick(() => {
      if (compareDate(v, this.value, type) > 0) {
        this.value = formatDate(addTime(v, 1, 'd'), this.type == DateInputType.Date ? this.pattern : (this.pattern + ' ' + this.timePattern))
        if (compareDate(this.value, this.max, type) > 0) {
          this.value = this.max
        }
        let pair = this.value.split(' ')
        this.selectedDate = pair[0]
        if (this.type === DateInputType.DateTime) {
          pair = pair[1].split(':')
          this.selectedTime = pair[1]
        }
      }
    })
  }
  onChange(obj: Record<string, any>) {
    let { value } = obj

    this.selectedDate = value

    this.__setValue()
    // datetime 有「确定」按钮做二次确认，其余类型选完即收起
    if (this.type !== DateInputType.DateTime) {
      this.datePanel.close()
    }
  }
  __setValue() {
    if (isBlank(this.selectedDate)) {
      this.selectedDate = formatDate(new Date(), 'yyyy-MM-dd')
    }
    let next: string
    if (this.type === DateInputType.DateTime) {
      next = formatDate(this.selectedDate + ' ' + this.selectedTime, this.pattern + ' ' + this.timePattern)
    } else if (this.type === DateInputType.Week) {
      next = dateToWeek(this.selectedDate)
    } else {
      next = formatDate(this.selectedDate, this.typePattern)
    }
    // 值没变就不发 change（例如重选当前日期、打开面板后又关掉）——
    // change 的语义是"用户提交了新值"，上游据此重跑取数/校验，空事件不该触发。
    const changed = next !== this.__lastValue
    this.__innerValue = next
    this.__lastValue = next
    if (!changed) return

    this.emit('change', { value: this.__innerValue })
    this.emit('update:value', { value: this.__innerValue })
  }
  openDatePanel() {
    // 禁用/加载中态不展开日历浮层：内部 input 虽 ?disabled，但日历图标的
    // @click 仍会走到这里，必须在入口拦住（与 Select.__showList 同口径）。
    if (this.disabled || this.loading) return
    this.firstPopup = true
    // week 的 selectedDate 由 watchValue 从周字符串反解，不参与这里的等值比较
    if (this.type !== DateInputType.Week && !isBlank(this.__innerValue) && compareDate(this.selectedDate, this.__innerValue) != 0) {
      this.selectedDate = formatDate(this.__innerValue, this.typePattern)
    }
    let inputValue = formatDate(this.__innerValue, this.timePattern)
    if (!isBlank(this.__innerValue) && this.type === 'datetime' && inputValue !== formatDate(this.selectedTime, this.timePattern)) {
      this.selectedTime = inputValue
    }
    this.nextTick(() => {
      this.datePanel.openBy(this)
    })
  }
  onClear() {
    // 已经是空值就不再发 change / clear，保持"clear 只在真的清掉内容时触发"
    if (this.__lastValue === '' && !this.value) return
    this.__innerValue = ''
    this.__lastValue = ''
    // 清空是值变更：只清 __innerValue 会让 value 仍停在旧日期，
    // 绑定 value 的宿主（表单、范围组件）下次渲染就把日期写回来
    this.updateProps({ value: '' })
    this.emit('input', { value: '' })
    this.emit('clear', { value: '' })
  }
  onBlur(obj: Record<string, any>) {
    const value = String(obj?.value ?? '')
    // 失焦不是提交：输入框里的值和已提交值一致（点进来又点出去、只开了下日历）
    // 就不应该发 change —— 否则监听方（预览筛选条等）会白白重跑一次。
    if (value === this.__lastValue) return
    this.__innerValue = value
    this.__lastValue = value
    this.emit('change', { value })
    this.emit('update:value', { value })
  }
  onFocus() {
    this.emit('focus')
  }
  clear() {
    this.__innerValue = this.selectedDate = this.selectedTime = ''
  }
  onClose() {
  }
  closePanel() {
    this.datePanel.close()
  }
}