import { classes, csscope, Csscope, emits, forEach, h, ifElse, ifTrue, prop, tag, Template, watch } from "compelem";
import { findIndex, isEqual } from "myfx";
import { FormControl } from "../FormControl";
import style from "./style.scss?tmpl";

/** 分段控制器的单个选项 */
export interface SegmentOption {
  /** 显示文本 */
  label: string;
  /** 选项值（与 value model 比较） */
  value: string | number;
  /** 图标：svg 函数，或已注册图标名（c-svg-xxx） */
  icon?: (() => Template) | string;
  /** 图片地址（位图/头像）。指定时优先于 icon 渲染为圆形图片 */
  image?: string;
  /** 是否禁用该项 */
  disabled?: boolean;
}

/**
 * 分段控制器
 * @attrs
 *  value {string|number} 当前选中值，受控 model 属性
 *  options {SegmentOption[]} 选项数组，每项 { label, value, icon?, image?, disabled? }
 *  block {boolean} 是否撑满整行，默认false
 *  divided {boolean} 在相邻选项之间显示分隔符（水平排列为竖线，垂直排列为横线），默认false
 *  vertical {boolean} 垂直排列（一列选项），默认false
 *  stacked {boolean} 图标/图片与文字上下堆叠，与 vertical 正交，默认false
 *  size {string} 尺寸 lg/md/sm/xs，默认 md
 *  name {string} 属性名词，匹配 formModel 的 key（FormControl）
 *  其他 FormControl 属性：disabled / readonly / plaintext
 * @models
 *  value 默认绑定属性
 * @events
 *  change({value, index, option}) 选中项变更
 *  update:value {value} value model 变更
 *
 * @author holyhigh2
 */
@emits('change', 'update:value')
@tag("ce-segmented")
export class Segmented extends FormControl {
  //////////////////////////////////// props
  @prop({ type: [String, Number], model: true }) value: string | number = '';
  @prop({ type: Array }) options: SegmentOption[] = [];
  @prop block = false;
  @prop divided = false;
  /** 垂直排列：主轴由水平改为垂直，滑块位移轴随之改变 */
  @prop vertical = false;
  /** 堆叠排列：选项内图标/图片与文字上下堆叠（需配合 icon 或 image 才有意义） */
  @prop stacked = false;

  @csscope(Csscope.INNER)
  static get css() {
    return style;
  }

  /////////////////////////////////// computed
  /** 当前选中项索引：-1 表示无匹配项 */
  get activeIndex(): number {
    return findIndex(this.options, (o: SegmentOption) => isEqual(o.value, this.value));
  }

  /** plaintext 模式下显示的选中项文本 */
  get currentLabel(): string {
    const cur = this.options.find(o => isEqual(o.value, this.value));
    return cur ? cur.label : '';
  }

  /////////////////////////////////// watches
  /**
   * 滑块位置不能用「索引 × 100/n%」的等分公式：`--ce-segmented-item-min-width:
   * fit-content` 允许各项按文字宽度不等宽（如「无 / 图标 / 圆点」），百分比滑块会
   * 落在「理论等分格」上，而选中项实际位置/宽度不同 —— 视觉上就是激活块里的文字
   * 左右留白一宽一窄。定位在渲染后按真实 DOM 的 offsetLeft/offsetWidth 计算。
   *
   * 响应式重渲染不经过 updated()，所以用 @watch + nextTick
   * 在本次 patch 之后补测；容器/字号变化由 ResizeObserver 兜底。
   */
  @watch(['value', 'options', 'vertical', 'plaintext', 'size'])
  watchThumb() {
    this.nextTick(() => this.__syncThumb());
  }

  //////////////////////////////////// lifecycles
  mounted() {
    this.__syncThumb();
    this.__observeItems();
  }

  /**
   * 只在销毁时断开 ResizeObserver。
   *
   * 断连可能只是 Overlay/Dialog 搬家（渲染根被搬到 document.body 再搬回），
   * mounted 不会重跑；在 disconnectedCallback 里断开会让重连后的滑块定位永久失效。
   */
  destroyed() {
    this.__thumbRo?.disconnect();
    this.__thumbRo = null;
    this.__observedItems = [];
  }

  /////////////////////////////////// thumb sync
  /** 观察每个选项的尺寸：字号/容器宽度/换行变化都会改变选项宽度 */
  __thumbRo: ResizeObserver | null = null;
  __observedItems: HTMLElement[] = [];
  /** 是否已经有过一次「可见尺寸」的定位；用于首次入场/抽屉首次展开时关闭过渡 */
  __thumbPositioned = false;

  __items(): HTMLElement[] {
    return Array.from(this.renderRoot?.querySelectorAll<HTMLElement>('.ce-segmented-item') ?? []);
  }

  __observeItems() {
    if (typeof ResizeObserver === 'undefined') return;
    const items = this.__items();
    // 元素集合没变就不重建观察器，避免 RO 回调 ↔ observe 互相触发。
    if (items.length === this.__observedItems.length && items.every((el, i) => el === this.__observedItems[i])) return;
    this.__observedItems = items;
    if (!this.__thumbRo) this.__thumbRo = new ResizeObserver(() => this.__syncThumb());
    this.__thumbRo.disconnect();
    items.forEach(el => this.__thumbRo!.observe(el));
  }

  /** 把滑块对齐到当前选中项的真实几何位置（水平：left/width；垂直：top/height） */
  __syncThumb() {
    const thumb = this.renderRoot?.querySelector<HTMLElement>('.ce-segmented-thumb');
    const container = this.renderRoot?.querySelector<HTMLElement>('.ce-segmented-items');
    if (!thumb) return;
    this.__observeItems();
    const idx = this.activeIndex;
    const target = idx >= 0 ? this.__items()[idx] : undefined;
    if (!target) {
      thumb.style.opacity = '0';
      return;
    }
    // 优先用相对 items 容器的 rect 差值：offsetLeft/offsetWidth 是取整值，在分数
    // 布局（如 32.75px）下会带来半像素级偏心；无布局环境（jsdom）回退到 offset*。
    const base = container?.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const hasLayout = !!base && rect.width > 0;
    const left = hasLayout ? rect.left - base!.left : target.offsetLeft;
    const top = hasLayout ? rect.top - base!.top : target.offsetTop;
    const width = hasLayout ? rect.width : target.offsetWidth;
    const height = hasLayout ? rect.height : target.offsetHeight;
    // 首次出现（页面入场 / 抽屉首次展开）时滑块还没有可见几何：此时若带过渡，
    // 会从 0×0 放大到选项尺寸，表现为「选中方块由小变大」的入场动画。首帧禁用
    // 过渡、写入最终几何并强制提交后，再恢复过渡；之后的选项切换照常滑动。
    const firstShow = !this.__thumbPositioned;
    if (firstShow) thumb.style.transition = 'none';
    if (this.vertical) {
      thumb.style.left = '0';
      thumb.style.width = '100%';
      thumb.style.top = `${top}px`;
      thumb.style.height = `${height}px`;
    } else {
      thumb.style.top = '0';
      thumb.style.height = '100%';
      thumb.style.left = `${left}px`;
      thumb.style.width = `${width}px`;
    }
    thumb.style.opacity = '1';
    if (firstShow) {
      void thumb.offsetWidth;
      thumb.style.transition = '';
      if (width > 0 && height > 0) this.__thumbPositioned = true;
    }
  }

  /////////////////////////////////// render
  render(): Template {
    return h`${ifElse(
      this.plaintext,
      () => h`${this.currentLabel}`,
      () => h`
    <div
      class="ce-segmented"
      role="radiogroup"
      aria-orientation="${this.vertical ? 'vertical' : 'horizontal'}"
      ${classes({
        'is-block': this.block,
        'is-divided': this.divided,
        'is-vertical': this.vertical,
        'is-stacked': this.stacked,
        'is-disabled': this.disabled,
        'is-readonly': this.readonly,
      })}
    >
      <div class="ce-segmented-items">
        <div class="ce-segmented-thumb"></div>
        ${forEach(this.options, (o: SegmentOption) => String(o.value), (o: SegmentOption, i: number) => h`
          <div
            class="ce-segmented-item"
            role="radio"
            aria-checked="${isEqual(o.value, this.value)}"
            aria-disabled="${!!o.disabled}"
            ${classes({ 'is-active': isEqual(o.value, this.value), 'is-disabled': !!o.disabled || this.disabled })}
            @click="${(e: Event) => this.onSelect(o, e)}"
          >
            ${ifTrue(!!o.image, () => h`<img class="ce-segmented-image" src="${o.image}" alt="" aria-hidden="true">`)}
            ${ifTrue(!o.image && !!o.icon, () => h`<ce-icon class="ce-segmented-icon" .svg="${o.icon}"></ce-icon>`)}
            <span class="ce-segmented-label">${o.label}</span>
          </div>
        `)}
      </div>
    </div>`)}`;
  }

  //////////////////////////////////// methods
  onSelect(option: SegmentOption, event?: Event) {
    if (this.disabled || this.readonly || option.disabled) return;
    if (isEqual(option.value, this.value)) return;
    const index = findIndex(this.options, (o: SegmentOption) => o === option);
    this.value = option.value;
    this.emit('change', { value: option.value, index, option }, event);
  }
}
