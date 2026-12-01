import { ICloseable } from "@/interfaces/ICloseable";
import { csscope, Csscope, emits, h, html, ifTrue, prop, tag, Template } from "compelem";
import { isBlank } from "myfx";
import { Close } from "../../../icons/icons";
import type { IconFactory } from "../../../icons/registry";
import { APPEARANCE_LAYER, AppearanceElem, AppearanceSize } from "../../../base/Appearance";
import style from "./style.scss?tmpl";
/**
 * 标签组件
 * size 是字号档位（xs–xl 对应 --ce-font-xs…--ce-font-xl），盒高按同一比例 1.7em 派生，
 * 不是「同字号只改留白」的密度档；需要密度变体时覆盖 --ce-tag-h。
 * @extends AppearanceElem
 * @attrs
 *  dot {boolean} 是否显示点，默认false
 *  closable {boolean} 是否显示关闭按钮，默认false
 *  iconSize {string} 同size，用于定义icon大小。为空时与标签文字同号（1em）
 *  icon {string|function} 图标名称（支持 c-svg-xx）或图标工厂
 *  append-icon {string|function} 图标名称（支持 c-svg-xx）或图标工厂
 *
 * @cssvars
 *  --ce-tag-px 左右内边距，按 size 派生，sm 默认 .6875em
 *  --ce-tag-h 标签高度，默认 1.7em（行盒 1.25em + 上下各 .225em，光学留白约 .35em）；
 *             嵌入输入框等固定高容器时下调它做紧凑密度
 *  --ce-tag-dot-size 圆点直径，sm 默认 6px
 * 
 * @events
 *  close 点击关闭按钮时触发
 *
 * @slots
 *  - 标签内容
 *
 * @author holyhigh2
 */
@emits('close')
@tag('ce-tag')
export class Tag extends AppearanceElem implements ICloseable {

  //////////////////////////////////// props
  @prop dot = false;
  @prop({ type: [String, Function] }) icon: string | IconFactory = "";
  @prop({ type: [String, Function] }) appendIcon: string | IconFactory = "";
  @prop iconSize = '';
  @prop({ type: Boolean }) closable: boolean = false
  appearance = 'pale'
  rounded = true
  // 标签是元信息，默认档取 sm（14px）；显式 size="md" 才升到正文 16px。
  // 与全库 md = --ce-font-md 的契约一致，不再出现「md 也是 14px」的第二套定义。
  size = AppearanceSize.SM

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }
  /////////////////////////////////// watches

  //////////////////////////////////// lifecycles
  render(): Template {
    return h`
      <div part="root" class="ce-tag">
        <slot name="prepend"></slot>
        ${ifTrue(!isBlank(this.icon), () => h`
          <ce-icon
            part="icon"
            .svg="${this.icon}"
            size="${this.iconSize}"
          >
          </ce-icon>
        `)}
        ${ifTrue(this.dot, () => h`<span part="dot" class="ce-tag-dot"></span>`)}
        <span class="ce-tag-content">
          <slot></slot>
        </span>
        ${ifTrue(!isBlank(this.appendIcon), () => h`
          <ce-icon
            .svg="${this.appendIcon}"
            size="${this.iconSize}"
          >
          </ce-icon>
        `)}
        <slot name="append"></slot>
        ${ifTrue(this.closable, () => h`<ce-icon class="ce-tag-close" .svg="${Close}" role="button" tabindex="0" aria-label="关闭标签" @click="${this.onClose}"></ce-icon>`)}
      </div>
      ${html(APPEARANCE_LAYER)}
    `;
  }
  mounted(): void {
    this.__watchColor(this.color, '')
  }
  //////////////////////////////////// methods
  onClose(e: MouseEvent) {
    this.emit('close', {}, e)
  }
}
