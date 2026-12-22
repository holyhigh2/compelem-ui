import { classes, CompElem, csscope, Csscope, h, ifTrue, prop, tag, Template } from "compelem";
import { isEmpty } from "myfx";
import { CheckCircleFill } from "../../../icons/defs/CheckCircleFill";
import { ExclamationCircleFill } from "../../../icons/defs/ExclamationCircleFill";
import { InfoFill } from "../../../icons/defs/InfoFill";
import { TimesCircleFill } from "../../../icons/defs/TimesCircleFill";
import type { IconFactory } from "../../../icons/registry";
import { t } from "../../../locale";
import style from "./style.scss?tmpl";

/** 状态码类结果页：没有图标，直接渲染大号数字 */
const CODE_STATUS = ['403', '404', '500'];
const GLYPHS: Record<string, IconFactory> = {
  success: CheckCircleFill,
  error: TimesCircleFill,
  warning: ExclamationCircleFill,
  info: InfoFill
};

/**
 * 结果页/反馈页。
 *
 * 用于表单提交、支付、导入导出、错误页等「一次操作结束后的交代」：
 * 状态图标 + 标题 + 副标题 + 补充内容 + 操作区。
 *
 * 与 ce-empty 的分工：empty 是「没有数据」，result 是「操作已有结果」；
 * 403/404/500 这类无内容可展示的整页状态也走 result，不要拿 empty 凑。
 *
 * @attrs
 *  status {string} 状态 info / success / warning / error / 403 / 404 / 500，默认 info
 *  title {string} 标题，为空时不渲染；403/404/500 由大号状态码承担标题职责，不要重复写
 *  sub-title {string} 副标题，为空时 403/404/500 取内置文案
 *
 * @slots
 *  - 结果下方的补充内容（如订单号、提示列表）
 *  extra 操作区（按钮组）
 *  icon 自定义图标，覆盖 status 的内置图标
 *
 * @author holyhigh2
 */
@tag('ce-result')
export class Result extends CompElem<null> {
  //////////////////////////////////// props
  @prop status = 'info';
  @prop title = '';
  @prop subTitle = '';

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  //////////////////////////////////// methods
  private get isCode(): boolean {
    return CODE_STATUS.includes(this.status);
  }

  private get glyph(): IconFactory {
    return GLYPHS[this.status] ?? InfoFill;
  }

  private get defaultSubTitle(): string {
    return this.isCode ? t('result.' + this.status) : '';
  }

  //////////////////////////////////// render
  render(): Template {
    const title = this.title;
    const subTitle = this.subTitle || this.defaultSubTitle;
    return h`
      <div class="ce-result" part="root">
        <div class="ce-result__icon" part="icon">
          <slot name="icon">
            ${ifTrue(this.isCode, () => h`<span class="ce-result__code">${this.status}</span>`)}
            ${ifTrue(!this.isCode, () => h`<ce-icon .svg="${this.glyph}"></ce-icon>`)}
          </slot>
        </div>
        <h3 class="ce-result__title" part="title" ${classes({ 'is-empty': !title })}>${title}</h3>
        <p class="ce-result__sub" part="subtitle" ${classes({ 'is-empty': !subTitle })}>${subTitle}</p>
        <div class="ce-result__content" part="content" ${classes({ 'is-empty': isEmpty(this.slots.default) })}>
          <slot></slot>
        </div>
        <div class="ce-result__extra" part="extra" ${classes({ 'is-empty': isEmpty(this.slots.extra) })}>
          <slot name="extra"></slot>
        </div>
      </div>
    `;
  }
}
