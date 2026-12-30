import { bind, computed, csscope, Csscope, emits, forEach, h, html, ifElse, ifTrue, prop, query, show, state, tag, Template, watch } from "compelem";
import { isBlank, isEmpty, isString, size, slice, trim } from "myfx";
import { CloseLine } from "../../../icons/defs/CloseLine";
import { nodesToHTML } from "../../../utils/utils";

import appearanceStyle from "../../../base/appearance.scss?tmpl";
import { formStyleSheet } from "../styleSheets";
import { BaseInput } from "./BaseInput";
import { Input } from "./Input";
import inputTagStyle from "./inputTag.scss?tmpl";
import { inputStyleSheet } from "./styleSheets";

/**
 * 标签输入框
 * @attrs
 *  max {number} 最大可输入标签数
 *  maxlength {number} 每个标签最大可输入字符数
 *  placeholder {string|string[]} 提示符
 *  trigger {string} 创建标签的触发按键，可选Enter/Space/Comma，默认 Enter
 *  clearable {boolean} 支持清除，默认false
 *  max-collapse-tags {number} 最大显示tag数，超过时会折叠标签并仅显示个数，默认0，小于1无效
 * @models
 *  value {Array<string>} tag数组，受控
 * @slots
 *  -(v,i,onClose) 自定义tag
 *  append
 * @events
 *  input({value}) 原生输入文本变化时触发（供 filterable 外层控件复用树搜索）
 *  keydown({value,event}) 原生键盘事件转发（供外层选择器处理开合/导航）
 *  focus({value}) / blur({value}) 原生焦点事件转发
 *  close({value,index}) 关闭某个tag时触发，index 为该 tag 在内部值数组中的位置
 *  clear 清除所有tag时触发
 *
 * @author holyhigh2
 */
@emits('update:value', 'input', 'keydown', 'focus', 'blur', 'close', 'clear')
@tag("ce-input-tag")
export class InputTag extends BaseInput {
  @query('ce-input')
  inputEl!: Input;

  static TriggerType = {
    Enter: 'Enter',
    Space: 'Space',
    Comma: 'Comma',
  }

  //////////////////////////////////// props

  @prop({ type: Array }) value: string[] = []
  /** 可选展示文本：value 仍作为标签身份，供外层按 key/path 精确关闭。 */
  @prop({ type: Array }) displayValues: string[] = []
  @prop trigger = InputTag.TriggerType.Enter
  @prop maxCollapseTags = 0
  // 为 Select 单选模式提供：隐藏内部 ce-input 的输入框，仅保留 prepend 文本与 append 图标
  @prop hideInput = false
  // 「已展开」状态（ce-select 下拉打开时置真）。hide-input 模式下内部 input 是
  // display:none，点开下拉不产生焦点，:focus-within 永远不成立；这里把状态透传给
  // 内层 ce-input，由它自己的 ::after 下划线动画响应（与聚焦时同一套动画）。
  @prop({ type: Boolean }) active = false

  @state __innerValue: string[] = this.value;
  @state __plusCount: number = 0;
  /** 待删除标签下标：空输入时首次 Backspace 只高亮最后一个 tag，再次 Backspace 才真正删除 */
  @state __armedIndex: number = -1;
  __armedTimer: ReturnType<typeof setTimeout> | undefined;

  @csscope(Csscope.GLOBAL)
  static get globalCss() {
    return appearanceStyle;
  }
  @csscope(Csscope.INNER)
  static get css() {
    return [formStyleSheet, inputStyleSheet, inputTagStyle];
  }

  /////////////////////////////////// watches
  @watch('value')
  watchValue(nv: string[]) {
    this.__innerValue = nv ?? []
    this.__disarmTag()
  }
  /////////////////////////////////// computed
  @computed
  get eachValue() {
    if (this.maxCollapseTags > 0) {
      this.__plusCount = size(this.__innerValue) - this.maxCollapseTags
      return slice(this.__innerValue, 0, this.maxCollapseTags)
    }
    return this.__innerValue
  }
  //////////////////////////////////// lifecycles
  onCloseBind: Function
  constructor() {
    super()
    this.onCloseBind = this.onClose.bind(this)
  }
  render(): Template {
    return h`
      <ce-input class="ce-input-tag ce-input-floating-icon ${this.hideInput ? 'ce-input-tag-hideinput' : ''}" clearable align="${this.align}" size="${this.size}" appearance="${this.appearance}" placeholder="${this.placeholder}" ?active="${this.active}" .maxlength="${this.maxlength}" ?disabled="${this.disabled}" ?readonly="${this.readonly}" ${bind(this.ariaAttrs)} @keyup="${this.onKeyup}" @keydown="${this.onKeydown}" @input="${this.onInput}" @focus="${this.onFocus}" @blur="${this.onBlur}">
        <div slot="prepend" class="ce-input-tags" style="display: contents;">
          ${forEach(this.eachValue, (v: string, _key: string | number, i: number) => v + " " + i + " " + (this.displayValues[i] ?? ''), (v: string, _key: string | number, i: number) => h`${ifElse(
      !!this.slotHooks.default,
      () => h`<span class="ce-input-tag-display ${i === this.__armedIndex ? 'ce-input-tag-armed' : ''}">${html(this.customTagHTML(v, i))}</span>`,
      () => h`<ce-tag content="${v}" closable class="${i === this.__armedIndex ? 'ce-input-tag-armed' : ''}" style="--ce-tag-h:1.5em" @close="${this.onClose}">${this.displayValues[i] ?? v}</ce-tag>`
    )}`)}
          ${ifTrue(this.maxCollapseTags > 0 && this.__plusCount > 0, () => h`
              <ce-tag style="--ce-tag-h:1.5em">+${this.__plusCount}</ce-tag>
          `)}
        </div>
        ${this.clearable}
        <span slot="append" class="ce-input-floating is-not-empty" >
          <ce-icon class="ce-input-close" .svg="${CloseLine}" @mousedown.stop @click.prevent="${this.onClear}" ${show(this.clearable && !isEmpty(this.__innerValue))}></ce-icon>
          <slot name="append"></slot>
        </span>
      </ce-input>
    `;
  }

  /**
   * 渲染使用者传入的自定义 tag 钩子（`ce-input-tag` 的 default 插槽）。
   * 钩子是编译子模板，DOM 挂在**写回调那个类**的 subViews 上 —— 只能经
   * `getSubViewNodes` 在 JS 里取一次性快照，再序列化成字符串给 `html()` 指令注入。
   */
  customTagHTML(v: any, i: number): string {
    const fn = this.slotHooks.default
    if (!fn) return ""
    return nodesToHTML(this.getSubViewNodes(fn, v, i, () => this.onClose(this.__innerValue[i])))
  }

  //////////////////////////////////// methods
  /** 原样转发原生输入事件；标签值仍只由 Enter/空格等 trigger 提交。 */
  onInput(obj: Record<string, any>) {
    this.__disarmTag()
    this.emit('input', obj)
  }
  onKeydown(obj: Record<string, any>) {
    this.emit('keydown', obj, obj.event)
    if (this.disabled || this.readonly) return
    const event = obj.event as KeyboardEvent | undefined
    if (!event || event.isComposing || event.keyCode === 229) return

    // 光标在文本中间/末尾时 Backspace 仍走原生删字；只有没有可删文本时（输入为空，
    // 或光标停在输入框最开头、紧挨最后一个 tag 后面）才操作末尾 tag。
    const inputValue = String(obj.value ?? this.inputEl?.value ?? '')
    const atInputStart = (obj.selectionStart ?? 0) === 0 && (obj.selectionEnd ?? 0) === 0
    if (event.key === 'Backspace' && (!inputValue || atInputStart)) {
      if (this.__armedIndex >= 0) {
        event.preventDefault()
        this.__removeArmedTag()
      } else if (!isEmpty(this.eachValue)) {
        // 第一次 Backspace 只进入待删除态，避免光标在 tag 后误删；短时间内再按一次才删除
        event.preventDefault()
        this.__armedIndex = this.eachValue.length - 1
        clearTimeout(this.__armedTimer)
        this.__armedTimer = setTimeout(() => {
          this.__armedIndex = -1
        }, 1500)
      }
      return
    }
    this.__disarmTag()
  }
  __disarmTag() {
    clearTimeout(this.__armedTimer)
    this.__armedTimer = undefined
    if (this.__armedIndex >= 0) this.__armedIndex = -1
  }
  __removeArmedTag() {
    const index = this.__armedIndex
    this.__disarmTag()
    if (index < 0 || index >= this.__innerValue.length) return
    const value = this.__innerValue[index]
    this.__innerValue = this.__innerValue.filter((_, i) => i !== index)
    this.__checkMax()
    this.inputEl?.focus()
    this.emit('update:value', { value: this.__innerValue })
    this.emit('close', { value, index })
  }
  onFocus(obj: Record<string, any>, event?: Event) {
    this.emit('focus', obj, event)
  }
  onBlur(obj: Record<string, any>, event?: Event) {
    this.__disarmTag()
    this.emit('blur', obj, event)
  }
  __checkMax() {
    let maxNum = parseInt(this.max + "")
    this.inputEl.toggleAttribute('readonly', maxNum > 0 && size(this.__innerValue) >= maxNum)
  }
  onKeyup({ event, value }: Record<string, any>) {
    if (this.disabled || this.readonly) return
    // 输入法组合态（如中文拼音选词的回车确认）不应创建标签
    if (event?.isComposing || (event as any)?.keyCode === 229) return
    if (event.key === this.trigger && this.trigger === InputTag.TriggerType.Enter ||
      event.key === " " && this.trigger === InputTag.TriggerType.Space ||
      (event.key === "," || event.key === "，") && this.trigger === InputTag.TriggerType.Comma
    ) {
      value = trim(value)
      if (this.trigger === InputTag.TriggerType.Comma) {
        value = value.replace(/[,，]$/, '')
      }
      if (this.__innerValue.includes(value)) return
      if (isBlank(value)) return

      let maxNum = parseInt(this.max + "")
      if (maxNum > 0 && size(this.__innerValue) >= maxNum) {
        return
      }

      this.__innerValue = [...this.__innerValue, value]
      this.nextTick(() => {
        this.__checkMax()

        this.inputEl.clear()
        this.inputEl.focus()
      })
      this.emit('update:value', { value: this.__innerValue })
    }
  }
  clear() {
    if (this.disabled) return
    this.__disarmTag()
    this.inputEl?.clear()
    this.inputEl?.toggleAttribute('readonly', false)
    this.__innerValue = []
    this.__checkMax()
    this.emit('update:value', { value: [] })
  }
  onClear() {
    if (this.disabled) return
    this.clear()
    this.emit('clear')
    this.inputEl.focus()
  }
  onClose(ev: string | Record<string, any>) {
    if (this.disabled || this.readonly) return
    this.__disarmTag()
    let v = isString(ev) ? ev : (ev.value ?? ev.detail?.value ?? ev.target?.getAttribute('content'))
    // 同名标签会重复（例如两位同名同事），indexOf 只能定位到第一个；把实际位置一并抛给外层
    const index = this.__innerValue.indexOf(v)
    this.__innerValue = this.__innerValue.filter(iv => iv != v)
    this.__checkMax()

    this.inputEl.focus()

    this.emit('update:value', { value: this.__innerValue })

    this.emit('close', { value: v, index })
  }
}