import { csscope, Csscope, emits, h, ifTrue, prop, query, show, state, styles, tag, Template } from "compelem";
import { AppearanceElem } from "../../../base/Appearance";
import { ChevronLeft, ChevronRight, Close, Rotate, ShrinkDiagonal, ZoomIn, ZoomOut } from "../../../icons/icons";
import { t } from "../../../locale";

import style from "./style.scss?tmpl";
enum ImgFit {
  Fill = 'fill',
  Contain = 'contain',
  Cover = 'cover',
  None = 'none',
  ScaleDown = 'scale-down'
}
/**
 * 图像组件
 * @attrs
 *  src {string} 图像地址
 *  low-src {string} 低精度图像地址
 *  alt {string} 备用文本描述
 *  crossorigin {string} 跨域设置，可选值anonymous / use-credentials
 *  fit {string} 图像适应方式，可选值：fill(默认) / contain / cover / none / scale-down
 *  lazy-loading {boolean} 延迟加载图像直到元素出现在视窗内，默认false
 *  preview {boolean} 点击图像打开全屏预览，默认false
 *  preview-src {string} 预览用的大图地址，为空时取 src
 *  preview-group {string} 预览分组名，同根节点内同名分组的图像可在一个浮层里左右切换
 *
 * @events
 *  load({img}) 图像加载成功后触发
 *  error({img}) 图像加载失败后触发
 *  preview({src,index,total}) 打开预览或切换预览图时触发
 *  close() 关闭预览时触发
 * @slots
 *  - 默认插槽，悬浮在图像上的内容，永久显示
 *  placeholder 占位插槽，仅在图像加载期间显示，成功加载后消失
 *
 * @author holyhigh2
 */
@emits('load', 'error', 'preview', 'close')
@tag('ce-img')
export class Img extends AppearanceElem {

  //////////////////////////////////// props
  @prop({ type: String }) src: string;
  @prop({ type: String }) lowsrc: string;
  @prop({ type: String }) alt: string;
  @prop({ type: String }) crossorigin: string;//anonymous / use-credentials
  @prop({ type: String }) fit: ImgFit = ImgFit.Fill;
  @prop lazyLoading = false
  @prop({ type: Boolean }) preview = false
  @prop({ type: String }) previewSrc: string;
  @prop({ type: String }) previewGroup: string;

  @state showImg = false
  // 预览态：缩放/旋转由组件自己持有，不写进 DOM 结构，避免每次操作重排
  @state previewing = false
  @state scale = 1
  @state rotate = 0
  // 打开预览时快照的分组成员与当前序号，单图预览时只有自身一项
  @state groupItems: { src: string; alt: string }[] = []
  @state groupIndex = 0

  @query('.ce-img__preview')
  previewEl: HTMLElement;

  private prevBodyOverflow = '';
  // 打开前的焦点位置，关闭后归还，避免焦点丢到 body
  private lastFocused: HTMLElement | null = null;

  //////////////////////////////////// styles
  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }
  /////////////////////////////////// watches

  /////////////////////////////////// computed

  //////////////////////////////////// lifecycles
  disconnectedCallback(): void {
    // 组件在预览态被移除时不能留下滚动锁
    if (this.previewing) this.closePreview();
  }

  render(): Template {
    return h`
      <div class="ce-img">
        ${ifTrue(this.preview, () => h`
          <button
            type="button"
            class="ce-img__trigger"
            part="trigger"
            aria-label="${t('img.preview')}"
            @click="${this.openPreview}"
          ></button>
        `)}
        <img class="ce-img-src-img"
          ${styles({
      'object-fit': this.fit,
      display: this.showImg ? 'block' : 'none'
    })}
          src="${this.src}"
          ?alt="${this.alt}"
          ?crossorigin="${this.crossorigin}"
          @error="${this.onError}"
          @load="${this.onLoad}"
          loading="${this.lazyLoading ? 'lazy' : 'eager'}"
        />
        <img
          ${styles({
      'object-fit': this.fit,
      display: this.showImg ? 'none' : 'block'
    })}
          src="${this.lowsrc}"
          ?crossorigin="${this.crossorigin}"
          loading="${this.lazyLoading ? 'lazy' : 'eager'}"
        />
        <div class="ce-img-placeholder" ${show(!this.showImg)}>
          <slot name="placeholder"></slot>
        </div>
        <div class="ce-img-content">
          <slot></slot>
        </div>
      </div>
      ${ifTrue(this.previewing, () => h`
        <div
          class="ce-img__preview"
          part="preview"
          role="dialog"
          aria-modal="true"
          aria-label="${t('img.preview')}"
          tabindex="-1"
          @click="${this.onPreviewBackdropClick}"
          @keydown="${this.onPreviewKeydown}"
        >
          <div class="ce-img__preview-toolbar" @click="${this.stopPropagation}">
            <button type="button" part="zoom-in" aria-label="${t('img.zoomIn')}" title="${t('img.zoomIn')}" @click="${this.zoomIn}"><ce-icon .svg="${ZoomIn}"></ce-icon></button>
            <button type="button" part="zoom-out" aria-label="${t('img.zoomOut')}" title="${t('img.zoomOut')}" @click="${this.zoomOut}"><ce-icon .svg="${ZoomOut}"></ce-icon></button>
            <button type="button" part="rotate" aria-label="${t('img.rotate')}" title="${t('img.rotate')}" @click="${this.rotate90}"><ce-icon .svg="${Rotate}"></ce-icon></button>
            <button type="button" part="reset" aria-label="${t('img.reset')}" title="${t('img.reset')}" @click="${this.resetTransform}"><ce-icon .svg="${ShrinkDiagonal}"></ce-icon></button>
            <button type="button" part="close" aria-label="${t('img.close')}" title="${t('img.close')}" @click="${this.closePreview}"><ce-icon .svg="${Close}"></ce-icon></button>
          </div>
          ${ifTrue(this.groupTotal > 1, () => h`
            <button
              type="button"
              class="ce-img__preview-nav"
              part="prev"
              aria-label="${t('img.prev')}"
              title="${t('img.prev')}"
              @click="${this.prevPreview}"
            ><ce-icon .svg="${ChevronLeft}"></ce-icon></button>
            <button
              type="button"
              class="ce-img__preview-nav ce-img__preview-nav--next"
              part="next"
              aria-label="${t('img.next')}"
              title="${t('img.next')}"
              @click="${this.nextPreview}"
            ><ce-icon .svg="${ChevronRight}"></ce-icon></button>
            <div class="ce-img__preview-counter" part="counter" aria-hidden="true">${this.counterText}</div>
          `)}
          <img
            class="ce-img__preview-img"
            part="preview-image"
            src="${this.activeSrc}"
            ?alt="${this.activeAlt}"
            ${styles({ transform: `scale(${this.scale}) rotate(${this.rotate}deg)` })}
            @click="${this.stopPropagation}"
          />
        </div>
      `)}
    `
  }

  //////////////////////////////////// methods
  private get previewable(): boolean {
    return this.preview && !!(this.previewSrc || this.src);
  }

  private get groupTotal(): number {
    return this.groupItems.length
  }

  // 浮层当前图：分组内取快照项，单图回落 preview-src / src
  private get activeSrc(): string {
    return this.groupItems[this.groupIndex]?.src || this.previewSrc || this.src
  }

  private get activeAlt(): string {
    return this.groupItems[this.groupIndex]?.alt || this.alt
  }

  // 页码写成整串：模板里相邻文本节点会被合并，避免 "1/3" 这类贴在一起的输出
  private get counterText(): string {
    return `${this.groupIndex + 1} / ${this.groupTotal}`
  }

  /**
   * 收集同组分员：只在自身所在根节点（document 或最近的 shadow root）内按 DOM 顺序查找，
   * 不穿透 shadow 边界，避免把另一棵子树里同名分组的图也拉进来。
   */
  private collectGroup(): void {
    const self = { src: this.previewSrc || this.src, alt: this.alt || '' }
    const group = this.previewGroup
    if (!group) {
      this.groupItems = [self]
      this.groupIndex = 0
      return
    }
    const root = this.getRootNode() as Document | ShadowRoot
    const members = (Array.from(root.querySelectorAll('ce-img')) as Img[]).filter(
      el => el instanceof Img && el.previewGroup === group && el.previewable
    )
    if (!members.includes(this)) members.push(this)
    if (members.length < 2) {
      this.groupItems = [self]
      this.groupIndex = 0
      return
    }
    this.groupItems = members.map(el => ({ src: el.previewSrc || el.src, alt: el.alt || '' }))
    this.groupIndex = Math.max(0, members.indexOf(this))
  }

  onError(e: Event) {
    if (this.src) {
      this.emit('error', { img: e.target }, e)
    }
  }
  onLoad(e: Event) {
    this.showImg = true
    this.emit('load', { img: e.target }, e)
  }

  private onContainerClick(e: Event): void {
    // 默认插槽里可能有交互元素（按钮/链接），点它们不触发预览
    const target = e.target as HTMLElement;
    if (target.closest('.ce-img-content, .ce-img-placeholder')) return;
    this.openPreview(e);
  }

  private onContainerKeydown(e: KeyboardEvent): void {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.openPreview(e);
    }
  }

  openPreview(e?: Event): void {
    if (!this.previewable || this.previewing) return;
    this.collectGroup();
    this.lastFocused = (this.getRootNode() as Document).activeElement as HTMLElement | null;
    this.scale = 1;
    this.rotate = 0;
    this.previewing = true;
    this.prevBodyOverflow = document.body.style.overflow;
    // 预览是全屏浮层，打开期间锁住页面滚动
    document.body.style.overflow = 'hidden';
    this.emit('preview', { src: this.groupItems[this.groupIndex].src, index: this.groupIndex, total: this.groupTotal }, e);
    // 等渲染完成再接管焦点，Esc 才能第一时间生效
    requestAnimationFrame(() => this.previewEl?.focus());
  }

  private goTo(index: number, e?: Event): void {
    const total = this.groupTotal
    if (total < 2) return
    const next = (index + total) % total
    if (next === this.groupIndex) return
    this.groupIndex = next
    // 换图后回到原始比例，避免上一张的缩放/旋转带过来
    this.scale = 1
    this.rotate = 0
    const item = this.groupItems[next]
    this.emit('preview', { src: item.src, index: next, total }, e)
  }

  prevPreview(e?: Event): void {
    this.goTo(this.groupIndex - 1, e)
  }

  nextPreview(e?: Event): void {
    this.goTo(this.groupIndex + 1, e)
  }

  closePreview(e?: Event): void {
    if (!this.previewing) return;
    this.previewing = false;
    document.body.style.overflow = this.prevBodyOverflow;
    this.emit('close', undefined, e);
    this.lastFocused?.focus?.();
    this.lastFocused = null;
  }

  private onPreviewBackdropClick(e: Event): void {
    // 只有点在遮罩本身（不是图片/工具栏）才关闭
    if (e.target === this.previewEl) this.closePreview(e);
  }

  private onPreviewKeydown(e: KeyboardEvent): void {
    switch (e.key) {
      case 'Escape':
        e.stopPropagation();
        this.closePreview(e);
        break;
      case '+':
      case '=':
        this.zoomIn(e);
        break;
      case '-':
        this.zoomOut(e);
        break;
      case '0':
        this.resetTransform();
        break;
      case 'ArrowLeft':
        // 阻止默认横向滚动，方向键只用于分组切换
        e.preventDefault();
        this.prevPreview(e);
        break;
      case 'ArrowRight':
        e.preventDefault();
        this.nextPreview(e);
        break;
    }
  }

  private stopPropagation(e: Event): void {
    e.stopPropagation();
  }

  private zoomBy(delta: number): void {
    this.scale = Math.min(5, Math.max(0.25, +(this.scale + delta).toFixed(2)));
  }

  zoomIn(_e?: Event): void {
    this.zoomBy(0.25);
  }

  zoomOut(_e?: Event): void {
    this.zoomBy(-0.25);
  }

  rotate90(): void {
    this.rotate = (this.rotate + 90) % 360;
  }

  resetTransform(): void {
    this.scale = 1;
    this.rotate = 0;
  }
}
