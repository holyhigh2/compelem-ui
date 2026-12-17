import { classes, h, prop, tag, Template, csscope, Csscope } from "compelem";
import { closest, isBoolean, isEmpty } from "myfx";
import { AppearanceElem, AppearanceDensity } from "../../../base/Appearance";

import { List } from "./List";
import style from "./style-header.scss?tmpl";
/**
 * 列表标题，可用于标识分组列表项
 * @attrs
 *  inset {boolean|string} 嵌入模式，分割线长度会减小，默认4rem
 *  density {string} 垂直密度档位 compact/default/loose，默认 loose
 * @slots
 *  - 标题内容
 *  append 标题右侧操作区（图标按钮等）；为空时不占位，单标题场景视觉不变
 * @parts
 *  title 标题容器（inset 的缩进只作用于它）
 *  append 右侧操作区容器
 * @cssvars
 *  --ce-list-header-font-size 标题字号，默认 --ce-text-overline-size
 *  --ce-list-header-font-weight 标题字重，默认 --ce-text-overline-weight
 *  --ce-list-header-line-height 标题行高，默认 --ce-text-overline-leading
 *  --ce-list-header-letter-spacing 标题字距，默认 --ce-text-overline-tracking
 *  --ce-list-header-color 标题文字色，默认 --ce-color-text-group
 *
 * @author holyhigh2
 */
@tag("ce-list-header")
export class ListHeader extends AppearanceElem {
  //////////////////////////////////// props
  @prop({ type: [Boolean, String] }) inset: boolean | string = false;
  parentList: List

  //////////////////////////////////// styles
  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }
  get cssVars() {
    return {
      '--list-header-inset': this.inset ? (isBoolean(this.inset) ? '4rem' : this.inset) : '0px'
    }
  }
  /////////////////////////////////// watches
  //////////////////////////////////// lifecycles
  constructor() {
    super()
    this.density = AppearanceDensity.Loose
  }
  mounted(): void {
    this.parentList = closest(this, n => n instanceof List, 'parentComponent')!
  }

  render(): Template {
    return h`<header class="ce-list-header" ${classes({
      [`ce-list-size-` + this.size]: true
    })} density="${this.effectiveDensity}">
        <span class="ce-list-header-title" part="title"><slot></slot></span>
        <!-- 无条件渲染：<slot> 不在 shadow 里时 slots 映射收不到内容；
             空态用 is-empty 隐藏（见 style-header.scss） -->
        <span class="ce-list-header-append" part="append"
          ${classes({ "is-empty": isEmpty(this.slots.append) })}><slot name="append"></slot></span>
    </header> `;
  }

  //////////////////////////////////// methods
}
