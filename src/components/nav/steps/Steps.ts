import { bind, classes, CompElem, csscope, Csscope, emits, forEach, h, ifTrue, prop, show, tag, Template } from 'compelem'
import { Check } from '../../../icons/defs/Check';
import { Close } from '../../../icons/defs/Close';
import { t } from '../../../locale'
import style from './style.scss?tmpl'

/** 步骤状态：等待、进行中、完成或错误。 */
export type StepStatus = 'wait' | 'process' | 'finish' | 'error'

/** ce-steps 的一个步骤。 */
export interface StepsItem {
  key: string | number
  title: string
  description?: string
  disabled?: boolean
  status?: StepStatus
}

/**
 * 步骤导航
 * @attrs
 *  items {array} 步骤列表，每项支持 key、title、description、disabled、status
 *  current {string|number|''} 当前步骤 key，受控 model 属性，默认空字符串
 *  vertical {boolean} 是否垂直排列，默认 false
 *  clickable {boolean} 是否允许点击或键盘选择步骤，默认 false
 * @models
 *  current 用户选择步骤后请求更新当前 key
 * @events
 *  update:current({value}) 请求外部更新当前步骤
 *  change({value,item,index}) 当前步骤变化时触发
 *  select({key,item,index}) 用户选择启用步骤时触发
 * @slots
 *  - 预留默认插槽
 * @methods
 *  select(index) 选择指定索引的步骤；仅 clickable 且启用时生效
 * @parts
 *  root 导航根节点
 *  list 步骤列表
 *  item 步骤项
 *  step 可点击的原生按钮
 *  indicator 状态符号
 *  title 步骤标题
 *  description 步骤描述
 * @a11y
 *  使用 nav/ol/li 与 aria-current=step；clickable 时使用原生 button，
 *  以 roving tabindex 支持方向键及 Home/End，禁用项不可聚焦或选择。
 * @author holyhigh2
 */
@emits('update:current', 'change', 'select')
@tag('ce-steps')
export class Steps extends CompElem {
  @prop({ type: Array }) items: StepsItem[] = []
  @prop({ type: [String, Number], model: true }) current: string | number | '' = ''
  @prop vertical = false
  @prop clickable = false

  @csscope(Csscope.INNER)
  static get css() {
    return [style]
  }

  /** 未显式指定状态时，根据 current 的位置推导步骤状态。 */
  statusOf(item: StepsItem, index: number): StepStatus {
    if (item.status) return item.status
    const currentIndex = this.items.findIndex(step => step.key === this.current)
    if (currentIndex < 0) return 'wait'
    if (index === currentIndex) return 'process'
    return index < currentIndex ? 'finish' : 'wait'
  }

  /** 状态的可读文案，用于可访问名称。 */
  statusLabel(status: StepStatus): string {
    switch (status) {
      case 'process': return t('steps.process')
      case 'finish': return t('steps.finish')
      case 'error': return t('steps.error')
      default: return t('steps.wait')
    }
  }

  /** 步骤按钮的完整可访问名称。 */
  labelOf(item: StepsItem, status: StepStatus): string {
    return `${item.title}, ${this.statusLabel(status)}`
  }

  /** roving tabindex 优先停靠当前启用项，否则停靠首个启用项。 */
  get rovingIndex(): number {
    const current = this.items.findIndex(item => !item.disabled && item.key === this.current)
    if (current >= 0) return current
    return this.items.findIndex(item => !item.disabled)
  }

  /**
   * 选择步骤。当前项、禁用项或非 clickable 模式不产生更新和事件。
   * @param index 步骤索引
   */
  select(index: number): void {
    if (!this.clickable) return
    const item = this.items[index]
    if (!item || item.disabled || item.key === this.current) return

    this.updateProps({ current: item.key })
    this.emit('update:current', { value: item.key })
    this.emit('change', { value: item.key, item, index })
    this.emit('select', { key: item.key, item, index })
  }

  /** 在启用步骤间循环移动并选择，Home/End 跳转到首尾启用步骤。 */
  onKeydown(event: KeyboardEvent): void {
    if (!this.clickable) return
    const key = event.key
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return

    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-index]')
    if (!button) return
    const from = Number(button.dataset.index)
    const enabled = this.items
      .map((item, index) => ({ item, index }))
      .filter(entry => !entry.item.disabled)
    if (!enabled.length) return

    event.preventDefault()
    const position = enabled.findIndex(entry => entry.index === from)
    let nextPosition: number
    if (key === 'Home') nextPosition = 0
    else if (key === 'End') nextPosition = enabled.length - 1
    else {
      const delta = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1
      nextPosition = (position + delta + enabled.length) % enabled.length
    }

    const next = enabled[nextPosition]
    this.select(next.index)
    this.renderRoot?.querySelector<HTMLButtonElement>(`button[data-index="${next.index}"]`)?.focus()
  }

  render(): Template {
    return h`
      <nav part="root" class="ce-steps" aria-label="${t('steps.label')}" ?vertical="${this.vertical}">
        <ol part="list" class="ce-steps__list">
          ${forEach(this.items, item => item.key, (item: StepsItem, _key, index) => {
            const status = this.statusOf(item, index)
            const current = item.key === this.current
            const tabindex = !this.clickable || item.disabled ? -1 : index === this.rovingIndex ? 0 : -1
            return h`
              <li part="item" class="ce-steps__item"
                ${classes({ 'is-current': current, 'is-disabled': !!item.disabled, [`is-${status}`]: true })}
                data-status="${status}" ${bind({ 'aria-disabled': item.disabled ? 'true' : null })} aria-current="${current ? 'step' : 'false'}">
                ${ifTrue(this.clickable, () => h`
                  <button part="step" class="ce-steps__step" type="button" data-index="${index}"
                    ?disabled="${!!item.disabled}" tabindex="${tabindex}"
                    aria-label="${this.labelOf(item, status)}" @keydown="${this.onKeydown}" @click="${() => this.select(index)}">
                    ${ifTrue(status === 'finish', () => h`
                      <span part="indicator" class="ce-steps__indicator" aria-hidden="true">
                        <ce-icon .svg="${Check}"></ce-icon>
                      </span>
                    `)}
                    ${ifTrue(status === 'error', () => h`
                      <span part="indicator" class="ce-steps__indicator" aria-hidden="true">
                        <ce-icon .svg="${Close}"></ce-icon>
                      </span>
                    `)}
                    ${ifTrue(status === 'wait' || status === 'process', () => h`
                      <span part="indicator" class="ce-steps__indicator" aria-hidden="true">${index + 1}</span>
                    `)}
                    <span part="title" class="ce-steps__title">${item.title}</span>
                    <span part="description" class="ce-steps__description" ${show(!item.description)}>${item.description}</span>
                  </button>
                `)}
                ${ifTrue(!this.clickable, () => h`
                  <div class="ce-steps__content">
                    ${ifTrue(status === 'finish', () => h`
                      <span part="indicator" class="ce-steps__indicator" aria-hidden="true">
                        <ce-icon .svg="${Check}"></ce-icon>
                      </span>
                    `)}
                    ${ifTrue(status === 'error', () => h`
                      <span part="indicator" class="ce-steps__indicator" aria-hidden="true">
                        <ce-icon .svg="${Close}"></ce-icon>
                      </span>
                    `)}
                    ${ifTrue(status === 'wait' || status === 'process', () => h`
                      <span part="indicator" class="ce-steps__indicator" aria-hidden="true">${index + 1}</span>
                    `)}
                    <span part="title" class="ce-steps__title">${item.title}</span>
                    <span part="description" class="ce-steps__description" ${show(!item.description)}>${item.description}</span>
                  </div>
                `)}
              </li>
            `})}
        </ol>
        <slot></slot>
      </nav>
    `
  }
}
