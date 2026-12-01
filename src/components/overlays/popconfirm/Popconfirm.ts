import { CompElem, css, csscope, Csscope, emits, h, ifTrue, prop, query, styles, tag, Template, watch } from "compelem";
import { Overlay } from "../overlay/Overlay";
import { captureFocus, restoreFocus } from "../overlay/layerHost";
import style from "./style.scss?tmpl";

/**
 * 气泡确认框，用于删除等轻量操作的原地确认
 * @attrs
 *  visible {boolean} 是否显示，受控 model 属性
 *  title {string} 标题
 *  description {string} 描述，支持纯文本
 *  confirmText {string} 确认按钮文字，默认「确定」
 *  cancelText {string} 取消按钮文字，默认「取消」
 *  confirmColor {string} 确认按钮颜色，默认 info
 *  placement {string} 相对触发元素的位置，默认 bottom-start
 *  width {number|string} 内容宽度，默认 280px
 *  offset {number} 与触发元素的间距（px），默认 8
 * @methods
 *  open() 打开
 *  close() 关闭
 * @slots
 *  trigger 触发气泡确认框的元素
 *  content 补充说明内容，显示在描述下方
 * @events
 *  confirm() 点击确认
 *  cancel() 点击取消
 *  open() 已打开
 *  close() 已关闭
 *  update:visible({value}) 显示状态变化
 */
@emits('confirm', 'cancel', 'open', 'close', 'update:visible')
@tag('ce-popconfirm')
export class Popconfirm extends CompElem {
  @query('ce-overlay')
  overlay: Overlay

  @prop({ type: Boolean, model: true }) visible = false
  @prop title = ''
  @prop description = ''
  @prop confirmText = '确定'
  @prop cancelText = '取消'
  @prop confirmColor = 'info'
  @prop placement = 'bottom-start'
  @prop({ type: [Number, String] }) width: number | string = '280px'
  @prop({ type: Number }) offset = 8

  #focusCaptured = false
  #skipTriggerOpen = false

  // 内容会被 Overlay 搬进独立的 body 级 shadow root，必须全局注入。
  @csscope(Csscope.GLOBAL)
  static get globalCss() {
    return [style];
  }

  @csscope(Csscope.HOST)
  static get hostCss() {
    return css`
      ce-popconfirm {
        display: inline-flex;
        position: relative;
      }
    `;
  }

  @watch('visible')
  watchVisible(nv: boolean) {
    if (nv) this.open();
    else this.close();
  }

  render(): Template {
    const offsetStyle = {
      [this.placement.startsWith('top') ? 'padding-bottom' : 'padding-top']: `${this.offset}px`
    }
    return h`
      <ce-overlay
        close-on-click backdrop="false" esc auto-active
        .visible="${this.visible}"
        placement="${this.placement}" width="${this.width}"
        @open="${this.onOverlayOpen}"
        @close="${this.onOverlayClose}"
        @update:visible="${this.onOverlayUpdate}"
      >
        <slot name="trigger" slot="trigger"></slot>
        <div class="ce-popconfirm__panel" role="alertdialog" aria-label="${this.title}" ${styles(offsetStyle)}>
          <div class="ce-popconfirm__body">
            ${ifTrue(!!this.title, () => h`<div class="ce-popconfirm__title">${this.title}</div>`)}
            ${ifTrue(!!this.description, () => h`<div class="ce-popconfirm__description">${this.description}</div>`)}
            <slot name="content"></slot>
          </div>
          <div class="ce-popconfirm__actions">
            <ce-button size="sm" appearance="subtle" color="text" @click="${this.onCancel}">${this.cancelText}</ce-button>
            <ce-button size="sm" appearance="pale" color="${this.confirmColor}" @click="${this.onConfirm}">${this.confirmText}</ce-button>
          </div>
        </div>
      </ce-overlay>
    `;
  }

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('pointerdown', this.onDocPointerDown, true);
    document.addEventListener('mousedown', this.onDocMouseDown, true);
    document.addEventListener('click', this.onDocClick, true);
  }

  disconnectedCallback(): void {
    document.removeEventListener('pointerdown', this.onDocPointerDown, true);
    document.removeEventListener('mousedown', this.onDocMouseDown, true);
    document.removeEventListener('click', this.onDocClick, true);
    super.disconnectedCallback();
  }

  #inTrigger(e: Event): boolean {
    const trigger = this.overlay?.triggerEl;
    if (!trigger) return false;
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target as EventTarget];
    return path.includes(trigger);
  }

  onDocPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || !this.#inTrigger(e)) return;
    if (!this.visible) return;
    this.#skipTriggerOpen = true;
    this.close();
  }

  onDocMouseDown = (e: MouseEvent) => {
    if (!this.#skipTriggerOpen) return;
    if (!this.#inTrigger(e)) {
      this.#skipTriggerOpen = false;
      return;
    }
    e.stopPropagation();
  }

  onDocClick = (e: MouseEvent) => {
    if (!this.#skipTriggerOpen) return;
    if (!this.#inTrigger(e)) {
      this.#skipTriggerOpen = false;
      return;
    }
    this.#skipTriggerOpen = false;
    e.stopPropagation();
  }

  #dispatch(name: string, detail: Record<string, any> = {}) {
    if (this.hasAttribute('emit-native')) return;
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: false, composed: false, cancelable: true }));
  }

  onOverlayUpdate(arg: Record<string, any>) {
    this.updateProps({ visible: !!arg?.value });
  }

  onOverlayOpen() {
    if (!this.#focusCaptured) {
      captureFocus(this);
      this.#focusCaptured = true;
    }
    this.updateProps({ visible: true });
    this.emit('open', {});
    this.#dispatch('open');
  }

  onOverlayClose() {
    this.#restoreFocus();
    this.#restoreFocus();
    this.emit('close', {});
    this.#dispatch('close');
  }

  #restoreFocus() {
    if (!this.#focusCaptured) return;
    restoreFocus(this);
    this.#focusCaptured = false;
  }

  open() {
    if (this.visible) return;
    if (!this.#focusCaptured) {
      captureFocus(this);
      this.#focusCaptured = true;
    }
    this.updateProps({ visible: true });
    this.emit('update:visible', { value: true });
    this.#dispatch('update:visible', { value: true });
  }

  close() {
    if (!this.visible) return;
    this.updateProps({ visible: false });
    this.emit('update:visible', { value: false });
    this.#dispatch('update:visible', { value: false });
    this.overlay?.close();
    this.#restoreFocus();
  }

  onConfirm() {
    this.emit('confirm', {});
    this.#dispatch('confirm');
    this.close();
  }

  onCancel() {
    this.emit('cancel', {});
    this.#dispatch('cancel');
    this.close();
  }
}
