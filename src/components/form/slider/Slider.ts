import { classes, computed, csscope, Csscope, emits, forEach, h, ifElse, ifTrue, prop, query, queryAll, state, styles, tag, Template, watch } from "compelem";
import { clamp, find, flatMap, isEmpty, lerp, map, range, toFixed } from "myfx";
import { relocateTooltip, tooltip } from "../../../directives/tooltip/Tooltip";
import { getOpacityColor } from "../../../utils/color";
import { beginDrag, type DragSessionHandle } from "../../../utils/dragSession";
import { FormControl } from "../FormControl";
import formStyle from "../style.scss?tmpl";
import style from "./style.scss?tmpl";

/**
 * `.ce-form-slider-bottom-tip` 的"高度撑子"：mark 全是绝对定位，容器本身
 * 没有在流内容 ⇒ 高度会塌成 0，需要一行不可见文字把行高撑起来。
 *
 * 不能用 HTML 实体写 `&nbsp;`：`h` 模板的静态文本**不做实体解码**，
 * 会字面渲染出 6 个字符 "&nbsp;"（实测 DOM 文本 = `"0 严谨1 发散0.3 推荐&nbsp;"`，
 * 用户可见且正好压在第一个 mark 上）。也不能写成裸 U+00A0 字符：编译器对静态
 * 文本做 trim 时会把 U+00A0 一起吃掉（`"\u00A0".trim() === ""`），撑子失效。
 * 用**文本位插值**送一个真实的不换行空格最稳（插值不进静态文本处理）。
 */
const MARK_SPACER = "\u00A0";
export type SliderAppearance = 'default' | 'line' | 'ring';
/**
 * 滑杆组件
 * @attrs
 *  appearance {string} 样式变体：default 经典粗轨道 / line 细线与药丸手柄 / ring 圆环手柄，默认default
 *  thumb-radius {number|string} 滑动按钮圆角半径，默认2
 *  thumb-size {number} 滑动按钮尺寸，默认18
 *  vertical {boolean} 是否垂直显示，默认false
 *  min {number} 最小值，默认0
 *  max {number} 最大值，默认100
 *  step {number} 滑动步长，默认0
 *  show-ticks {boolean|string} 显示由step确定的分割点 
 *  hide-thumb {boolean} 隐藏滑动按钮
 *  tick-size {number} 默认3 
 *  marks {object} 在min ~ max范围内标记的标尺标签
 *  value {number} 滑动值，总会在 min ~ max 之间。
 *  thumb-color {string} 活动按钮颜色
 *  track-color {string} 轨道颜色
 *  track-size {number} 默认5 
 *  track-filled-color {string} 已填充轨道颜色
 *  tooltip {boolean|string} 是否在滑动按钮上显示tooltip，默认true。如果是字符串always则保持显示
 *  
 *  其他FormControl属性
 * @slots
 *  prepend
 *  append
 *  thumb
 * 
 * @events
 * 
 *
 * @author holyhigh2
 */
@emits('update:value')
@tag("ce-slider")
export class Slider extends FormControl {
  //////////////////////////////////// props
  @prop({ type: String }) appearance: SliderAppearance = 'default';
  @prop({ type: [Boolean, String] }) tooltip: boolean | string = true;
  @prop({ type: [String, Number] }) thumbRadius: string | number = 2;
  @prop thumbSize = 18;
  @prop thumbColor: string = '';
  @prop trackColor: string = '';
  @prop trackSize = 5;
  @prop trackFilledColor: string = '';
  @prop marks = {}
  @prop min = 0;
  @prop max = 100;
  @prop({
    type: Number, isValid(value: any, props?: Record<string, any>) {
      return value >= 0;
    }
  }) step = 0;
  @prop tickSize = 3;
  @prop showTicks = false;
  @prop vertical = false;
  @prop hideThumb = false
  @prop({ type: Number }) value!: number;

  @state private filled = 0;
  @state private __innerValue = this.value

  private lastPos = 0;
  private interval = 0;

  @csscope(Csscope.INNER)
  static get css() {
    return [formStyle, style];
  }

  @query('.ce-form-slider-track')
  trackEl: HTMLElement
  @query('.ce-form-slider-track-filled')
  trackFilledEl: HTMLElement
  @query('.ce-form-slider-thumb')
  thumbEl: HTMLElement
  @queryAll('.track .tick')
  allTicks: HTMLElement[]
  /////////////////////////////////// watches
  @watch('value')
  watchValue(nv: number) {
    // plaintext 模式下 render 只输出 value 文本，没有 track/thumb；
    // mounted() 里有 `if (!this.trackEl) return` 守卫，watch 路径却没有 ⇒
    // 切到 plaintext 后再改 value 会 `undefined.offsetWidth` 直接抛 TypeError。
    if (!this.trackEl) return
    const span = this.max - this.min
    const ratio = span > 0 ? (nv - this.min) / span : 0
    let pos = this._trackLen() * ratio
    this._moveThumb(pos)
    this.lastPos = pos
    // thumb 被程序化挪走 ⇒ 挂在它上面的 tooltip（alwaysShow）不会自己跟（没有任何事件可听）
    relocateTooltip(this.thumbEl)
  }
  @watch('segments')
  function(nv: number[]) {
    this.nextTick(() => {
      this._moveThumb(this.lastPos)
    })
  }
  /////////////////////////////////// computed
  /** 归一化样式变体，非法值回落 default */
  get sliderAppearance(): SliderAppearance {
    return this.appearance === 'line' || this.appearance === 'ring' ? this.appearance : 'default'
  }

  /** 当前变体下的轨道粗细；显式传入非默认 track-size 时以用户值为准 */
  get trackThickness(): number {
    const size = Number(this.trackSize)
    if (size !== 5) return size
    if (this.sliderAppearance === 'line') return 2
    if (this.sliderAppearance === 'ring') return 6
    return size
  }

  /** 手柄宽度：line 为竖向药丸（垂直时横置），ring 为圆形，default 跟随 thumb-size */
  get thumbWidth(): number {
    const size = Number(this.thumbSize)
    if (size !== 18) return size
    if (this.sliderAppearance === 'line') return this.vertical ? 24 : 12
    if (this.sliderAppearance === 'ring') return 28
    return size
  }

  /** 手柄高度：与 thumbWidth 配对，保证非方形变体在垂直模式下也保持正确朝向 */
  get thumbHeight(): number {
    const size = Number(this.thumbSize)
    if (size !== 18) return size
    if (this.sliderAppearance === 'line') return this.vertical ? 12 : 24
    if (this.sliderAppearance === 'ring') return 28
    return size
  }

  /** 手柄圆角：变体使用胶囊/正圆，显式 thumb-radius 优先 */
  get thumbRadiusCss(): string {
    if (String(this.thumbRadius) !== '2') {
      return parseFloat(this.thumbRadius + '') == this.thumbRadius
        ? this.thumbRadius + 'px'
        : this.thumbRadius + ''
    }
    if (this.sliderAppearance === 'line') return 'var(--ce-round-pill)'
    if (this.sliderAppearance === 'ring') return '50%'
    return '2px'
  }

  get tickWidth(): number {
    if (this.sliderAppearance === 'line') return this.vertical ? Math.max(Number(this.tickSize) * 2, 6) : 1
    return Number(this.tickSize)
  }

  get tickHeight(): number {
    if (this.sliderAppearance === 'line') return this.vertical ? 1 : Math.max(Number(this.tickSize) * 2, 6)
    return Number(this.tickSize)
  }

  @computed
  get segments(): number[] {
    let segments = (this.max - this.min) / this.step
    let interval = this.interval = 100 / segments
    if (this.step == 0) return []
    return map(range(1, Math.ceil(segments)), p => {
      return p * interval
    })
  }

  @computed
  get markLabels(): Array<number | string>[] {
    let min = this.min
    let max = this.max
    let len = max - min
    if (isEmpty(this.marks)) return []
    return flatMap(this.marks, (m, k) => {
      let kn = parseFloat(k)
      if (kn < min) return [];
      if (kn > max) return [];
      return [[((kn - min) / len * 100).toFixed(2), m]]
    })
  }

  //////////////////////////////////// lifecycles
  /**
   * 挂载后按当前值重钉一次 thumb。
   *
   * 为什么需要：`@watch('value')` 可能在挂载期就触发，那时轨道尚未布局
   * （offsetWidth/offsetHeight === 0）⇒ 位置 = 0 × ratio = 0，thumb 被钉在
   * 轨道起点；而之后 value prop 不变、watch 不触发，thumb 永远
   * 停在 0%。
   *
   * 刻意不走 watchValue / _moveThumb：那两个结尾会 emit
   * `update:value`，挂载期不该对外广播「值变了」（受控方会收到一次
   * 凭空的变化通知）。这里只做定位 + 同步 __innerValue。
   */
  mounted() {
    this.nextTick(() => {
      if (!this.trackEl || !this.thumbEl) return;
      const span = this.max - this.min;
      const ratio = span > 0 ? (Number(this.value) - this.min) / span : 0;
      this.lastPos = this._trackLen() * ratio;
      this._applyPerc(ratio * 100);
      this.__innerValue = Number(this.value);
      // 同上：重钉 thumb 后同步提示框（挂载期 tooltip 往往已经先算过一次坐标）
      relocateTooltip(this.thumbEl);
    });
  }

  render(): Template {
    // 分支用结构指令表达，render() 只返回一个主视图 h`` 模板
    return h`${ifElse(
      this.plaintext,
      () => h`${this.value}`,
      () => h`
      <div
        part="root"
        class="ce-form-slider"
        ${classes({
      "is-disabled": this.disabled,
      "is-vertical": this.vertical,
      "ce-form-slider-line": this.sliderAppearance === 'line',
      "ce-form-slider-ring": this.sliderAppearance === 'ring'
    })}
        ${styles({
      color: this.color,
      cursor: this.hideThumb ? '' : 'pointer'
    })}
      >
        <div
          part="prepend"
          class="ce-form-slider-prepend"
          ${styles({
      'margin-inline-end': this.slots.prepend ? '1rem' : ''
    })}
        >
          <slot name="prepend"></slot>
        </div>
        <div
          part="control"
          class="ce-form-slider-control"
          ${styles({ width: this.vertical ? Math.max(this.thumbWidth, this.thumbHeight) + 'px' : '' })}
          @pointerdown="${this.onMousedown}"
        >
          <div
            part="track"
            class="ce-form-slider-track"
            ${styles({
      height: this.vertical ? '' : this.trackThickness + 'px',
      width: this.vertical ? this.trackThickness + 'px' : '',
      'border-radius': this.round ? 'var(--ce-round-lg)' : '',
      'background-color': getOpacityColor(this.trackColor, .5),
    })}
          >
            <div
              part="track-filled"
              class="ce-form-slider-track-filled"
              ${styles({
      left: this.vertical ? '' : this.filled + 'px',
      'background': this.trackFilledColor,
      'transition': this.hideThumb ? 'all .3s' : '',
      'border-radius': this.round ? 'var(--ce-round-lg)' : ''
    })}
            >
            </div>
            ${forEach(this.showTicks ? this.segments : [], (p, i) => i, (p, i) => h`
              <div
                part="tick"
                class="ce-form-slider-tick"
                data-perc="${p}"
                ${styles({
      left: this.vertical ? '' : p + '%',
      bottom: this.vertical ? p + '%' : '',
      width: this.tickWidth + 'px',
      height: this.tickHeight + 'px'
    })}
              >
              </div>
            `)}
          </div>
          <div
            part="thumb"
            class="ce-form-slider-thumb"
            ${tooltip({ content: this.__innerValue + '', placement: this.vertical ? 'right' : 'top', alwaysShow: this.tooltip == 'always', disabled: !this.tooltip || this.disabled, dragFollow: true })}
            ${styles({
      'min-width': this.thumbWidth + 'px',
      'min-height': this.thumbHeight + 'px',
      display: this.hideThumb ? 'none' : '',
      'background-color': this.thumbColor,
      'border-radius': this.thumbRadiusCss
    })}
          >
            <slot name="thumb"><span part="thumb-dot" class="ce-form-slider-thumb-dot"></span></slot>
          </div>
        </div>
        <div
          part="append"
          class="ce-form-slider-append"
          ${styles({
      'margin-inline-start': this.slots.append ? '1rem' : ''
    })}
        >
          <slot name="append"></slot>
        </div>
        <div part="marks" class="ce-form-slider-bottom-tip">
          ${forEach(!isEmpty(this.marks) ? this.markLabels : [], (x, i) => i, ([p, label], i) => h`
            <div
              part="mark"
              class="ce-form-slider-mark"
              data-perc="${p}"
              ${styles({
      left: this.vertical ? '' : p + '%',
      bottom: this.vertical ? p + '%' : '',
    })}
            >
              ${label}
            </div>
          `)}
          ${ifTrue(!isEmpty(this.marks), () => h`<div>${MARK_SPACER}</div>`)}
        </div>
      </div>
    `)}`;
  }

  //////////////////////////////////// methods

  #drag: DragSessionHandle | null = null

  destroyed(): void {
    this.#drag?.end(false)
    this.#drag = null
  }

  onMousedown(e: MouseEvent) {
    if (this.hideThumb || this.disabled) return;
    let pos = this._offsetFrom(e)
    this._moveThumb(pos)
    this.renderRoot?.classList.add('is-dragging')
    e.preventDefault();
    this.lastPos = pos;

    this.#drag?.end(false)
    this.#drag = beginDrag(this, e as PointerEvent, {
      onMove: (ev) => {
        pos = this._offsetFrom(ev)
        this._moveThumb(pos)
        this.lastPos = pos
      },
      onEnd: () => this.onDragEnd()
    })
  }
  onDragEnd() {
    this.#drag = null
    this.renderRoot?.classList.remove('is-dragging')
  }
  /** 轨道可用长度：横向取宽，纵向取高 */
  private _trackLen() {
    return this.vertical ? this.trackEl.offsetHeight : this.trackEl.offsetWidth
  }
  /** 指针位置换算成轨道起点的偏移：横向从左侧算，纵向从底部算（值向上增长） */
  private _offsetFrom(e: MouseEvent) {
    const rect = this.trackEl.getBoundingClientRect()
    return this.vertical ? rect.bottom - e.clientY : e.clientX - rect.left
  }
  /** 把百分比写到 thumb / 已填充轨道，横向用 left+width，纵向用 bottom+height */
  private _applyPerc(perc: number) {
    if (this.vertical) {
      this.thumbEl.style.left = '50%'
      this.thumbEl.style.bottom = `${perc}%`
      if (this.trackFilledEl) {
        this.trackFilledEl.style.width = ''
        this.trackFilledEl.style.height = `${perc}%`
      }
    } else {
      this.thumbEl.style.bottom = ''
      this.thumbEl.style.left = `${perc}%`
      if (this.trackFilledEl) {
        this.trackFilledEl.style.height = ''
        this.trackFilledEl.style.width = `${perc}%`
      }
    }
  }
  _moveThumb(pos: number) {
    let totalLen = this._trackLen()
    pos = clamp(pos, 0, totalLen)
    let perc = totalLen > 0 ? pos / totalLen * 100 : 0

    if (this.step > 0) {
      let nextSeg = find(this.segments, seg => seg > perc) ?? 100
      let midValue = nextSeg - this.interval / 2
      if (perc < midValue) {
        perc = nextSeg - this.interval
      } else {
        perc = nextSeg
      }

      if (this.showTicks) {
        this.allTicks.forEach(tick => {
          let tickPerc = parseFloat(tick.dataset.perc + '')
          if (tickPerc < perc) {
            tick.classList.add('is-filled')
          } else {
            tick.classList.remove('is-filled')
          }
        })
      }
    }

    this._applyPerc(perc)

    this.__innerValue = parseFloat(toFixed(lerp(this.min, this.max, perc / 100), 1))
    this.emit('update:value', { value: this.__innerValue })
  }
  onChange(e: Event) {
  }
}