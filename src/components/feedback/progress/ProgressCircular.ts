
import { TipPlacement } from "@/constants";
import { ColorHelper } from "@/utils/color";
import { bind, classes, CompElem, computed, css, csscope, Csscope, forEach, h, ifTrue, prop, state, styles, tag, Template, watch } from "compelem";
import style from "./style.scss?tmpl";
import { describeSegments, normalizeSegments, type ProgressSegment, type ProgressSegmentSlice } from "./segments";
/**
 * 环形进度条
 * @attrs
 *  value {number} 进度数值，支持小数，最大100。默认0
 *  width {number} 进度条宽度
 *  r {number} 圆形半径
 *  indeterminate {boolean} 模糊状态，显示loading效果。默认false
 *  rounded {boolean} 圆角进度条，默认true
 *  color {string} 进度条颜色
 *  hide-track {boolean} 隐藏轨道，默认false
 *  segments {array} 分段数据，每项支持 value/color/label；设置后按弧段渲染并忽略 value
 *  total {number} 分段总量(分母)，默认0表示取各段之和；合计不足时余量留空轨道
 *  startAngle {number} 弧线起始角度，0 为 12 点方向、顺时针为正，默认0
 *  sweepAngle {number} 弧线扫过角度，1~360，默认360；180 即半圆，配合 startAngle 可做开口仪表盘，indeterminate 下忽略
 *  tipPlacement {string} 提示内容位置start/insidestart/center/insideend/end，默认end
 *  
 * @slots
 *  - 提示内容
 *
 * @author holyhigh2
 */
@tag('ce-progress-circular')
export class ProgressCircular extends CompElem {

  //////////////////////////////////// props
  @prop width = 5;
  @prop r = 16;
  @prop color = '';
  @prop indeterminate = false;
  @prop rounded = true;
  @prop hideTrack = false;
  @prop({ type: [Number, String] }) value = 0
  @prop({ type: Array }) segments: ProgressSegment[] = []
  @prop({ type: Number }) total = 0
  @prop({ type: Number }) startAngle = 0
  @prop({ type: Number }) sweepAngle = 360
  @state __innerValue = 0;
  @prop tipPlacement = TipPlacement.Center


  @csscope(Csscope.INNER)
  static get css() {
    return [style, css`
      :host {
        display: inline-block;
      }
    `];
  }
  get cssVars() {
    return {
      '--pc-stroke-dasharray-0': this.perimeter,
      '--pc-stroke-dasharray-100': `${this.perimeter * 0.8}, ${this.perimeter * 1}`,
      '--pc-stroke-dashoffset-100': `-${this.perimeter * 0.2 * 0.1}px`,
    }
  }

  /////////////////////////////////// watch
  @watch("color", { immediate: true })
  __watchColor(nv: any, ov: any) {
    if (nv === ov && nv === undefined) return
    ColorHelper.setColor(nv, this.style, `--color`)
  }
  @watch('value', { immediate: true })
  watchValue(v: number) {
    if (v > 100) v = 100
    if (v < 0) v = 0
    this.__innerValue = v
  }
  /////////////////////////////////// computed
  @computed
  get size() {
    return this.r * 2
  }
  @computed
  get perimeter() {
    return 2 * Math.PI * this.r
  }
  /** 归一化后的分段；indeterminate 下的"总量未知"没有构成可言，直接为空 */
  get __slices(): ProgressSegmentSlice[] {
    return this.indeterminate ? [] : normalizeSegments(this.segments, this.total)
  }
  get __segmented() {
    return this.__slices.length > 0
  }
  /** 与 svg 视口保持一致的外扩值（预留线宽），供外层与分段层共用 */
  get __viewBox() {
    const b = this.__box
    return `${b.x} ${b.y} ${b.w} ${b.h}`
  }
  get __svgW() {
    return this.__box.w + 'px'
  }
  get __svgH() {
    return this.__box.h + 'px'
  }
  get __cx() {
    return this.__box.cx
  }
  get __cy() {
    return this.__box.cy
  }
  /** 起始角归一化到 [0,360)，0 为 12 点方向、顺时针为正 */
  get __startDeg() {
    const a = Number(this.startAngle)
    if (!Number.isFinite(a)) return 0
    return ((a % 360) + 360) % 360
  }
  /** 扫过角度，压到 [1,360]；非法值回到整圆 */
  get __sweepDeg() {
    const s = Number(this.sweepAngle)
    if (!Number.isFinite(s)) return 360
    return Math.min(360, Math.max(1, s))
  }
  /** 开口形态：只有非整圆才需要按弧长重算，整圆沿用原来的 dashoffset 算法 */
  get __open() {
    return !this.indeterminate && this.__sweepDeg < 359.99
  }
  /** 可用弧长（整圆为周长，开口为 sweep 对应的那一段） */
  get __arcLength() {
    return this.perimeter * this.__sweepDeg / 360
  }
  /** 弧线自身需要额外旋转的角度：SVG 圆从 3 点方向起画，CSS 里默认 -90 */
  get __rotateDeg() {
    return this.__startDeg - 90
  }
  /**
   * 用 SVG 的 transform 表现属性旋转，而不是 CSS transform：
   * 属性里的 rotate(a cx cy) 直接以用户坐标系的圆心为基点，不受 transform-box /
   * transform-origin 的解析差异影响（分段把视口挪到负坐标后，CSS 那套会绕错点）。
   * indeterminate 例外：那一支完全交给 CSS 动画，属性会与 keyframes 抢同一个 transform。
   */
  get __rotate() {
    if (this.indeterminate) return ''
    return 'rotate(' + this.__rotateDeg + ' ' + this.__cx + ' ' + this.__cy + ')'
  }

  /**
   * svg 视口。整圆保持原来的正方形画布；开口形态则收缩到「弧的外接盒」，
   * 这样半圆不会在半屏空白里居中，中心插槽的静态位置正好落在弧的视觉中心。
   */
  get __box() {
    const pad = this.width / 2 + 1
    const round = (n: number) => Math.round(n * 1000) / 1000
    if (!this.__open) {
      const s = this.size + pad * 2
      return { x: 0, y: 0, w: s, h: s, cx: s / 2, cy: s / 2 }
    }
    const r = this.r
    const a0 = this.__startDeg
    const a1 = a0 + this.__sweepDeg
    // 弧的外接盒由两端点 + 落在区间内的四个极值点决定
    const angles = [a0, a1]
    for (const c of [0, 90, 180, 270]) {
      const k = Math.ceil((a0 - c) / 360)
      const cand = c + k * 360
      if (cand > a0 && cand < a1) angles.push(cand)
    }
    const xs = angles.map(a => r * Math.sin(a * Math.PI / 180))
    const ys = angles.map(a => -r * Math.cos(a * Math.PI / 180))
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    return {
      x: round(minX - pad),
      y: round(minY - pad),
      w: round(maxX - minX + pad * 2),
      h: round(maxY - minY + pad * 2),
      // 用户坐标里圆心固定在原点；视口的负平移由 viewBox 负责，不能在这里再叠一次
      cx: 0,
      cy: 0,
    }
  }

  /** 单值模式下的可见弧长：开口时两端各让出线帽半径，避免圆角越过开口 */
  get __thumbLen() {
    if (!this.__open) return this.__arcLength
    const cap = this.rounded ? this.width / 2 : 0
    const avail = Math.max(0, this.__arcLength - cap * 2)
    return Math.round(avail * this.__innerValue / 100 * 100) / 100
  }
  get __thumbDash() {
    return this.__open ? `${this.__thumbLen} ${this.perimeter}` : `${this.perimeter}`
  }
  get __thumbOffset() {
    if (this.__open) return -(this.rounded ? this.width / 2 : 0)
    // 整圆：留 0.01 的缝，闭合处的两个圆角线帽才不会叠出凸起
    const v = this.__innerValue > 99.99 ? 99.99 : this.__innerValue
    return this.perimeter - this.perimeter * v / 100
  }
  get __thumbLinecap() {
    // 长度为 0 的圆角线帽会被画成一个点，0% 时退回平头
    return this.rounded && this.__thumbLen > 0.5 ? 'round' : ''
  }
  /** 轨道同样按弧线渲染，开口才不会被整圆轨道露馅 */
  get __trackDash() {
    if (!this.__open) return ''
    const cap = this.rounded ? this.width / 2 : 0
    // 圆头轨道要按线帽内缩，否则两端的圆头会越过弧段端点露出一截灰尖
    return `${Math.max(0, this.__arcLength - cap * 2)} ${this.perimeter}`
  }
  get __trackOffset() {
    return this.__open && this.rounded ? -(this.width / 2) : 0
  }
  //////////////////////////////////// lifecycles
  constructor() {
    super()
  }

  /**
   * 单个环段的弧长与起点偏移。
   *
   * 圆角线帽会在两端各外扩 width/2，直接把相邻段首尾相接会互相盖住；
   * 所以每段都按「线帽半径 + 半个缝隙」向内收缩，收缩后几何端点正好落在区间边界上，
   * 视觉缝隙恒为 --progress-segment-gap，与线宽无关。
   */
  #sliceArc(slice: ProgressSegmentSlice) {
    const perimeter = this.perimeter
    const arcTotal = this.__arcLength
    const cap = this.rounded ? this.width / 2 : 0
    const gap = 2
    const rawStart = (slice.start / 100) * arcTotal
    const rawLen = (slice.percent / 100) * arcTotal

    if (!this.__open && slice.percent >= 99.99) {
      // 满环：dasharray 闭合处两个圆角线帽会叠出一个凸起，留一丝缝避开
      const length = perimeter - 0.01
      return { dashArray: `${length} ${perimeter}`, offset: 0 }
    }

    // 开口处的首末端点只需要让出线帽，不需要额外的段间缝隙
    const openStart = this.__open && slice.start <= 0.0001
    const openEnd = this.__open && slice.end >= 99.999
    const trimStart = openStart ? cap : cap + gap / 2
    const trimEnd = openEnd ? cap : cap + gap / 2
    // 段比线帽还短时按段长对半收缩，否则会算出负长度、弧段反向
    const tS = Math.min(trimStart, rawLen / 2)
    const tE = Math.min(trimEnd, rawLen / 2)
    // 极小段按 1px 保底，否则在 r=16 上 1% 只有约 1px 弧长，肉眼直接消失
    const length = Math.max(1, rawLen - tS - tE)
    return { dashArray: `${length} ${perimeter}`, offset: -(rawStart + tS) }
  }

  render(): Template {
    return h`
      <div
        class="ce-progress-circular"
        ${classes({
      "ce-progress-indeterminate": this.indeterminate,
      "is-segmented": this.__segmented
    })}
        ${styles({
      'justify-content': this.tipPlacement == TipPlacement.Center ? 'center' : '',
      color: this.color
    })}
      >
        ${ifTrue(this.tipPlacement == TipPlacement.Start, () => h`
          <div class="ce-progress-outside ce-progress-outside-start">
            <slot></slot>
          </div>
        `)}
        <svg
          ${styles({
      width: this.__svgW,
      height: this.__svgH
    })}
          xmlns="http://www.w3.org/2000/svg"
          ${bind(this.__segmented ? { role: 'img', 'aria-label': describeSegments(this.__slices) } : {})}
          *view-box:camel="${this.__viewBox}"
        >
          <g fill="none" stroke="gray" stroke-width="${this.width}">
            <circle
              *cx="${this.__cx}"
              *cy="${this.__cy}"
              *r="${this.r}"
              class="ce-progress-track"
              transform="${this.__rotate}"
              stroke-dashoffset="${this.__trackOffset}"
              ${styles({
      'stroke-dasharray': this.__trackDash,
      'stroke': this.hideTrack ? 'none' : '',
      'stroke-linecap': this.__open && this.rounded ? 'round' : ''
    })}
            />
            <circle
              *cx="${this.__cx}"
              *cy="${this.__cy}"
              *r="${this.r}"
              stroke-dashoffset="${this.__thumbOffset}"
              stroke-dasharray="${this.__thumbDash}"
              class="ce-progress-thumb"
              transform="${this.__rotate}"
              ${styles({
      'stroke-linecap': this.__thumbLinecap,
      // 必须保持静态节点：写成 ifTrue 分支后编译器会用 HTML 命名空间创建 <circle>，
      // 插进 svg 里既不绘制、也不认 stroke-dasharray，所以这里只做显示切换
      'display': this.__segmented ? 'none' : ''
    })}
            />
            ${ifTrue(this.__segmented, () => h`
            ${forEach(this.__slices, slice => slice.index, (slice) => {
      const arc = this.#sliceArc(slice)
      // 动态生成的 <circle> 若直接写在模板根上没有 svg 祖先，编译器会按 HTML 命名空间
      // 创建，插进 svg 后不参与渲染；套一层 <svg> 让它落到 SVG 命名空间里。
      // 这层 svg 必须做「坐标透明」的容器：不挂 viewBox、不给 x/y/width/height，
      // 并放开裁剪，子元素才会与直接写在父 svg 里完全同位。
      return h`
              <svg class="ce-progress-segment" overflow="visible">
              <circle
                *cx="${this.__cx}"
                *cy="${this.__cy}"
                *r="${this.r}"
                stroke-dasharray="${arc.dashArray}"
                stroke-dashoffset="${arc.offset}"
                class="ce-progress-thumb is-segment"
                transform="${this.__rotate}"
                ${styles({
        'stroke': slice.color,
        'stroke-linecap': this.rounded ? 'round' : ''
      })}
              />
              </svg>
              `
    })}
            `)}
          </g>
        </svg>
        ${ifTrue(this.tipPlacement == TipPlacement.Center, () => h`
          <div class="ce-progress-content">
            <slot></slot>
          </div>
        `)}
        ${ifTrue(this.tipPlacement == TipPlacement.End, () => h`<slot></slot>`)}
      </div>
    `;
  }

  //////////////////////////////////// methods

}
