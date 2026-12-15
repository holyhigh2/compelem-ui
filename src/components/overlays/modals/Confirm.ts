import { css, csscope, Csscope, h, ifTrue, model, tag, Template } from "compelem";
import { Modal } from "./Modal";
/**
 * 确认框，用于外部调用
 *
 * @slots
 *  default 弹框内容
 *
 * @author holyhigh2
 */
@tag("ce-confirm")
export class Confirm extends Modal {
  @csscope(Csscope.INNER)
  static get css() {
    return [css`:host{position: fixed;}`]
  }
  //////////////////////////////////// props

  /////////////////////////////////// watches

  //////////////////////////////////// lifecycles
  constructor() {
    super();
  }

  render(): Template {
    return h`
      <ce-dialog
        class="ce-confirm"
        backdrop="true"
        .esc="${(this.esc)}"
        ${model(this.visible, 'visible')}
      >
        ${ifTrue(!!this._title, () => h`<div class="ce-modal-title" style="--ce-modal-title-size: var(--ce-font-xl);">${this._title}</div>`)}
        ${ifTrue(!!this.message, () => h`<div class="ce-modal-body">${this.message}</div>`)}
        <slot></slot>
        <div class="ce-modal-actions">
          <ce-button appearance="pale" @click="${this.onConfirmClick}">${(this.confirmBtnText)}</ce-button>
          <ce-button color="text" appearance="subtle" @click="${this.onCancelClick}">${(this.cancelBtnText)}</ce-button>
        </div>
      </ce-dialog>
    `;
  }

  //////////////////////////////////// methods
}
