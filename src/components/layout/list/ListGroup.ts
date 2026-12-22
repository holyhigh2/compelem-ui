import { classes, csscope, Csscope, h, ifTrue, prop, state, tag, Template } from "compelem";
import { closest, isBlank, isEmpty } from "myfx";
import { AppearanceElem, AppearanceDensity } from "../../../base/Appearance";

import { ChevronDown } from "../../../icons/defs/ChevronDown";
import { List } from "./List";
import style from "./style-group.scss?tmpl";
/**
 * 列表组容器
 * @attrs
 *  title {string} 标题
 *  expanded {boolean} 是否展开组，默认true
 *  collapsable {boolean} 是否可折叠，默认true
 * @slots
 *  prepend 前置内容
 *  
 * @author holyhigh2
 */
@tag("ce-list-group")
export class ListGroup extends AppearanceElem {
  //////////////////////////////////// props
  parentList: List
  @prop({ type: String, required: true }) title: string;
  @prop expanded = true
  @prop collapsable = true

  @state layer = 0

  //////////////////////////////////// styles
  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }
  /////////////////////////////////// watches
  //////////////////////////////////// lifecycles
  constructor() {
    super()
    this.density = AppearanceDensity.Loose
  }
  mounted(): void {
    this.parentList = closest(this, n => n instanceof List, 'parentComponent')!
    this.layer = 0
    closest(this.parentComponent!, n => {
      if (n instanceof List) return true
      if (n instanceof ListGroup) {
        this.layer++
      }
      return false;
    }, 'parentComponent')
  }

  render(): Template {
    return h`
      <div
        class="ce-list-group"
        ${classes({
      "is-expanded": this.expanded
    })}
      >
        <ce-list-item part="trigger" link @click="${this.toggleExpand}">
          <slot name="prepend" slot="prepend"></slot>
          <span part="title">
            ${ifTrue(!isBlank(this.title), () => h`${this.title}`)}
            ${ifTrue(!isEmpty(this.slots.title), () => h`<slot name="title" slot="title"></slot>`)}
          </span>
          ${ifTrue(this.collapsable, () => h`<ce-icon part="append" slot="append" class="ce-list-caret" .svg="${ChevronDown}"></ce-icon>`)}
        </ce-list-item>
        <div part="children" class="ce-list-children">
          <slot></slot>
        </div>
      </div>
    `;
  }

  //////////////////////////////////// methods
  toggleExpand() {
    if (!this.collapsable) return
    // 组件内不能直接给 prop 赋值（E-PROP-ASSIGN）：props 由外部单向传入。
    // 内部写回必须走 updateProps —— 它直写 __data_ 并更新对应信号，
    // 是 0.30 里唯一真正落值的通道（`this.expanded = x` 只会被丢弃）。
    this.updateProps({ expanded: !this.expanded })
  }
}
