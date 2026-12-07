import { CompElem, csscope, Csscope, emits, h, ifTrue, prop, query, state, styles, tag, Template, watch } from "compelem";
import { AppearanceSize } from "../../../constants";
import { IColorable } from "../../../interfaces/IColorable";
import { t } from "../../../locale";
import { ColorHelper } from "../../../utils/color";
import style from "./style.scss?tmpl";
/**
 * 正文文本组件。
 *
 * 解决的是「把排版契约收进组件」：字号/行高/省略规则/复制与展开行为统一，
 * 不用每个业务组件重写一遍 text-overflow。
 *
 * 与 ce-heading 的分工：heading 是标题层级（h1–h6 语义与字号梯度），
 * text 是正文层级（xs–xl 字号 + 溢出策略）。
 *
 * @attrs
 *  size {string} 字号档位 xs–xl，对应 --ce-font-xs…--ce-font-xl，默认 md
 *  color {string} 文字颜色，支持命名色（primary/info/success/warning/error/text）或任意色值，默认 currentColor
 *  lines {number} 最多显示行数，0(默认) 不限制；1 为单行省略；>1 为多行省略
 *  expandable {boolean} 是否在内容被省略时显示「展开/收起」，默认 false
 *  copyable {boolean} 是否显示复制按钮，默认 false
 *
 * @events
 *  copy({text, ok}) 复制完成（ok 为 false 表示浏览器拒绝了剪贴板写入）
 *  expand() 展开
 *  collapse() 收起
 *
 * @slots
 *  - 文本内容
 *
 * @author holyhigh2
 */
@emits('copy', 'expand', 'collapse')
@tag('ce-text')
export class Text extends CompElem<null> implements IColorable {

  //////////////////////////////////// props
  @prop size: AppearanceSize = AppearanceSize.MD;
  @prop({ type: String }) color: string = '';
  @prop lines = 0;
  @prop({ type: Boolean }) expandable = false;
  @prop({ type: Boolean }) copyable = false;

  @state expanded = false;
  /** 折叠态下内容是否真的溢出（jsdom 等无布局环境下恒为 false，不显示切换按钮） */
  @state overflowing = false;
  @state copied = false;

  @query('.ce-text__content')
  contentEl: HTMLElement;

  private resizeObserver?: ResizeObserver;
  private copiedTimer?: number;

  // 正文需要同时约束宿主（字号/颜色）与内部内容（省略），故用 INNER + :host 选择器
  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  /////////////////////////////////// watches
  @watch('color', { immediate: true })
  __watchColor(nv: any) {
    ColorHelper.setColor(nv, this.style, '--ce-text-color');
  }

  //////////////////////////////////// lifecycles
  mounted(): void {
    this.measure();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.measure());
      this.resizeObserver.observe(this);
    }
  }

  /**
   * 每次视图落盘后重算溢出：lines / expanded / 内容变化都会走到这里。
   * 不用 @watch 是因为 overflowing 只有在布局之后才可判定（信号在渲染前触发）。
   */
  afterUpdate(): void {
    this.measure();
  }

  /**
   * 只在销毁时释放 ResizeObserver。
   *
   * 不能用 disconnectedCallback：Overlay/Dialog 会把内容搬到 document.body 再搬回，
   * 断连只是搬家、不是销毁；在那里断开后 mounted 不会重跑，重连后溢出检测永久失效。
   * 观察器跨断连保留，搬回来后尺寸变化时照常回调。
   */
  destroyed(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    if (this.copiedTimer) {
      clearTimeout(this.copiedTimer);
      this.copiedTimer = undefined;
    }
  }

  //////////////////////////////////// methods
  /** 内容变化（插槽重新分配）时重算溢出 */
  slotChange(_slot: HTMLSlotElement, name: string): void {
    if (!name) {
      this.measure();
    }
  }

  /** 折叠态比较滚动高度与可视高度；展开态不需要切换按钮 */
  private measure(): void {
    if (!this.expandable || this.lines <= 0 || this.expanded) {
      if (!this.expandable || this.lines <= 0) this.overflowing = false;
      return;
    }
    const el = this.contentEl;
    if (!el) return;
    const overflowing = el.scrollHeight - el.clientHeight > 1;
    if (overflowing !== this.overflowing) {
      this.overflowing = overflowing;
    }
  }

  private toggle(e: Event): void {
    this.expanded = !this.expanded;
    if (this.expanded) {
      this.emit('expand', undefined, e);
    } else {
      this.emit('collapse', undefined, e);
    }
  }

  private async copy(e: Event): Promise<void> {
    const text = (this.textContent ?? '').trim();
    if (!text) return;

    let ok = true;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(text);
    } catch {
      ok = this.fallbackCopy(text);
    }

    if (ok) {
      this.copied = true;
      if (this.copiedTimer) clearTimeout(this.copiedTimer);
      this.copiedTimer = window.setTimeout(() => {
        this.copied = false;
        this.copiedTimer = undefined;
      }, 1500);
    }
    this.emit('copy', { text, ok }, e);
  }

  /** 无 Clipboard API（非安全上下文 / 旧浏览器）时的降级路径 */
  private fallbackCopy(text: string): boolean {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    textarea.remove();
    return ok;
  }

  //////////////////////////////////// render
  render(): Template {
    const clamped = this.lines > 0 && !this.expanded;
    return h`
      <span class="ce-text" part="root">
        <span
          class="ce-text__content"
          part="content"
          ${styles(clamped ? {
      display: '-webkit-box',
      '-webkit-box-orient': 'vertical',
      '-webkit-line-clamp': String(this.lines),
      overflow: 'hidden'
    } : {})}
        ><slot></slot></span>
        ${ifTrue(this.expandable && this.lines > 0 && this.overflowing, () => h`
          <button
            type="button"
            class="ce-text__action"
            part="toggle"
            aria-expanded="${this.expanded ? 'true' : 'false'}"
            @click="${this.toggle}"
          >${this.expanded ? t('text.collapse') : t('text.expand')}</button>
        `)}
        ${ifTrue(this.copyable, () => h`
          <button
            type="button"
            class="ce-text__action"
            part="copy"
            aria-label="${t('text.copy')}"
            title="${t('text.copy')}"
            @click="${this.copy}"
          >${this.copied ? t('text.copied') : t('text.copy')}</button>
        `)}
      </span>
    `;
  }
}
