import { classes, CompElem, csscope, Csscope, emits, forEach, h, ifTrue, prop, query, QueryCache, styles, tag, Template, watch } from "compelem";
import { ChevronLeft } from "../../../icons/defs/ChevronLeft";
import { ChevronRight } from "../../../icons/defs/ChevronRight";
import { t } from "../../../locale";
import style from "./style.scss?tmpl";

export interface CarouselItem {
  title?: string;
  description?: string;
  image?: string;
  [key: string]: unknown;
}

let seq = 0;

/**
 * 轮播容器，用 items 数组提供幻灯片，支持自动播放、循环、指示点与左右箭头。
 *
 * @attrs
 *  items {array} 幻灯片列表，元素形如 {title, description, image}
 *  active {number} 当前下标，model 属性
 *  effect {string} 切换效果，slide 横向位移（默认）/ fade 叠加淡入
 *  autoplay {boolean} 是否自动播放，默认 false
 *  interval {number} 自动播放间隔（毫秒），默认 4000
 *  loop {boolean} 是否循环播放，默认 true
 *  arrows {boolean} 是否显示左右箭头，默认 true
 *  dots {boolean} 是否显示指示点，默认 true
 *  swipe {boolean} 是否允许指针拖拽切换，默认 true；fade 效果下不生效
 *  pauseOnHover {boolean} 悬停时暂停自动播放，默认 false
 *
 * @events
 *  change({index}) 当前幻灯片变化时触发
 *  update:active 当前下标变化
 *
 * @parts
 *  root 根节点、viewport 幻灯片视口、track 幻灯片轨道、slide 单项、dots 指示点区、arrows 箭头区
 *
 * @author holyhigh2
 */
@emits('change', 'update:active')
@tag('ce-carousel')
export class Carousel extends CompElem<null> {
  @prop({ type: Array, attribute: false }) items: CarouselItem[] = [];
  @prop({ type: Number, model: true }) active = 0;
  @prop({ type: String }) effect = 'slide';
  @prop autoplay = false;
  @prop({ type: Number }) interval = 4000;
  @prop loop = true;
  @prop arrows = true;
  @prop dots = true;
  @prop swipe = true;
  @prop pauseOnHover = false;

  @query('.ce-carousel__viewport', QueryCache.ONCE) viewport: HTMLElement;
  @query('.ce-carousel__track', QueryCache.ONCE) track: HTMLElement;

  /** 实例内的幻灯片 id 前缀，供指示点的 aria-controls 引用 */
  #uid = `ce-carousel-${++seq}`;
  #timer: ReturnType<typeof setInterval> | undefined;
  /** 拖拽中的指针状态；非空表示正在进行手势 */
  #drag: { id: number; startX: number; moved: boolean } | undefined;

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  @watch('autoplay')
  watchAutoplay(): void {
    this.#restart();
  }

  @watch('interval')
  watchInterval(): void {
    this.#restart();
  }

  mounted(): void {
    this.#restart();
  }

  destroyed(): void {
    this.#stop();
  }

  #restart(): void {
    this.#stop();
    if (this.autoplay && this.items.length > 1) {
      this.#timer = setInterval(() => this.next(), this.interval);
    }
  }

  #stop(): void {
    if (this.#timer !== undefined) {
      clearInterval(this.#timer);
      this.#timer = undefined;
    }
  }

  private slideId(index: number): string {
    return `${this.#uid}-slide-${index}`;
  }

  go(index: number): void {    const count = this.items.length;
    if (!count) return;
    const next = this.loop
      ? ((index % count) + count) % count
      : Math.max(0, Math.min(count - 1, index));
    if (next === this.active) return;
    this.updateProps({ active: next });
    this.emit('update:active', { value: next });
    this.emit('change', { index: next });
  }

  next(): void {
    this.go(this.active + 1);
  }

  prev(): void {
    this.go(this.active - 1);
  }

  private onKeydown(e: KeyboardEvent): void {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.prev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.next();
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.swipe || this.effect === 'fade' || this.items.length < 2 || e.button !== 0) return;
    this.#drag = { id: e.pointerId, startX: e.clientX, moved: false };
    // 手势期间不自动切换，否则会与位移叠加
    this.#stop();
    this.viewport.setPointerCapture(e.pointerId);
  }

  private onPointerMove(e: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    // 小于阈值视为点击抖动，不进入拖拽视觉
    if (!drag.moved && Math.abs(dx) < 4) return;
    drag.moved = true;
    this.track.classList.add('is-dragging');
    this.track.style.transform = `translateX(calc(${-this.active * 100}% + ${dx}px))`;
  }

  private onPointerUp(e: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    this.#drag = undefined;
    this.track.classList.remove('is-dragging');
    // 位移由模板重新写入；先按当前下标还原，避免阈值未过时停在拖拽位置
    this.track.style.transform = `translateX(-${this.active * 100}%)`;
    const limit = (this.viewport?.clientWidth ?? 0) * 0.15;
    if (drag.moved && Math.abs(dx) > limit) {
      if (dx < 0) this.next();
      else this.prev();
    }
    this.#restart();
  }

  private onPointerCancel(e: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || drag.id !== e.pointerId) return;
    this.#drag = undefined;
    this.track.classList.remove('is-dragging');
    this.track.style.transform = `translateX(-${this.active * 100}%)`;
    this.#restart();
  }

  private onMouseEnter(): void {
    if (this.pauseOnHover) this.#stop();
  }

  private onMouseLeave(): void {
    if (this.pauseOnHover) this.#restart();
  }

  render(): Template {
    const count = this.items.length;
    const fade = this.effect === 'fade';
    return h`
      <div
        class="ce-carousel"
        part="root"
        tabindex="0"
        role="region"
        aria-roledescription="carousel"
        aria-label="${t('carousel.label')}"
        @keydown="${this.onKeydown}"
        @mouseenter="${this.onMouseEnter}"
        @mouseleave="${this.onMouseLeave}"
        ${classes({ 'is-fade': fade, 'is-slide': !fade, 'is-swipe': this.swipe && !fade })}
      >
        <div
          class="ce-carousel__viewport"
          part="viewport"
          aria-live="${this.autoplay ? 'off' : 'polite'}"
          @pointerdown="${this.onPointerDown}"
          @pointermove="${this.onPointerMove}"
          @pointerup="${this.onPointerUp}"
          @pointercancel="${this.onPointerCancel}"
        >
          <div class="ce-carousel__track" part="track" ${styles({ transform: fade ? 'none' : `translateX(-${this.active * 100}%)` })}>
            ${forEach(this.items, (item: CarouselItem) => String(item?.title ?? ''), (item: CarouselItem, i: number) => h`
              <div
                class="ce-carousel__slide"
                part="slide"
                id="${this.slideId(i)}"
                role="group"
                aria-roledescription="slide"
                aria-label="${t('carousel.slideLabel', { index: i + 1, total: this.items.length })}"
                ${classes({ 'is-active': i === this.active })}
                aria-hidden="${i !== this.active}"
              >
                ${ifTrue(!!item?.image, () => h`<img class="ce-carousel__image" src="${item.image}" alt="${item.title ?? ''}" draggable="false">`)}
                ${ifTrue(!!item?.title, () => h`<div class="ce-carousel__title">${item.title}</div>`)}
                ${ifTrue(!!item?.description, () => h`<div class="ce-carousel__desc">${item.description}</div>`)}
              </div>
            `)}
          </div>
        </div>
        ${ifTrue(this.arrows && count > 1, () => h`
          <div class="ce-carousel__arrows" part="arrows">
            <button type="button" class="ce-carousel__arrow" aria-label="${t('carousel.prev')}" @click="${() => this.prev()}"><ce-icon .svg="${ChevronLeft}"></ce-icon></button>
            <button type="button" class="ce-carousel__arrow" aria-label="${t('carousel.next')}" @click="${() => this.next()}"><ce-icon .svg="${ChevronRight}"></ce-icon></button>
          </div>
        `)}
        ${ifTrue(this.dots && count > 1, () => h`
          <div class="ce-carousel__dots" part="dots" role="tablist" aria-label="${t('carousel.dotsLabel')}">
            ${forEach(this.items, (item: CarouselItem) => String(item?.title ?? ''), (_item: CarouselItem, i: number) => h`
              <button
                type="button"
                role="tab"
                class="ce-carousel__dot"
                aria-controls="${this.slideId(i)}"
                ${classes({ 'is-active': i === this.active })}
                aria-selected="${i === this.active}"
                aria-label="${t('carousel.goTo', { index: i + 1 })}"
                @click="${() => this.go(i)}"
              ></button>
            `)}
          </div>
        `)}
      </div>
    `;
  }
}
