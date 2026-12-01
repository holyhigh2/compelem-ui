import { classes, CompElem, csscope, Csscope, emits, h, prop, tag, Template, watch } from "compelem";
import { dispatchNativeFallback } from "../../../utils/utils";
import { Menu, type MenuItem } from "../menu/Menu";
import style from "./style.scss?tmpl";

if (typeof customElements !== "undefined" && !customElements.get("ce-menu")) {
  customElements.define("ce-menu", Menu);
}

/**
 * 顶部导航条
 * @attrs
 *  items {array} 菜单项，支持 key、text、icon、disabled、section、children
 *  activeKey {string|number} 当前激活项的稳定 key
 *  ariaLabel {string} 导航可访问名称
 *  borderMode {boolean} 使用border模式，默认false
 *  appearance {string} 激活项外观：default / underlined / pill / block，默认 default
 *  color {string} 激活项高亮主色（CSS 颜色）；未设置时用 --ce-color-primary
 * @events
 *  select({item,key,index,el,path}) 菜单项激活时触发，参数与 ce-menu 一致
 * @slots
 *  brand() 可放置logo信息
 *  center() 中部内容，绝对居中于整条 navbar
 *  right() 右侧内容框
 * @parts
 *  left/center/right 外部可通过::part(left/center/right)设置样式
 * @author holyhigh2
 */
@emits('select')
@tag('ce-navbar')
export class Navbar extends CompElem {
  @prop({ type: Array }) items: MenuItem[] = [];
  @prop({ type: [String, Number] }) activeKey: string | number = "";
  @prop({ type: String }) ariaLabel = "";
  @prop borderMode = false;
  @prop appearance = "default";
  @prop({ type: String }) color: string;

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  @watch("color", { immediate: true })
  watchColor(nv: string) {
    if (nv) this.style.setProperty("--ce-navbar-active-color", nv);
    else this.style.removeProperty("--ce-navbar-active-color");
  }

  render(): Template {
    return h`
    <div class="ce-navbar" ${classes({ "ce-navbar-border": this.borderMode, ["ce-navbar-appearance-" + this.appearance]: true })}>
      <div class="ce-navbar-container">
        <div part="left" class="ce-navbar-left-part">
          <div class="ce-navbar-brand">
            <slot name="brand"></slot>
          </div>
          <div class="ce-navbar-items">
            <ce-menu
              class="ce-navbar-nav"
              inline navigation round submenu-trigger="click"
              .vertical="${false}"
              .items="${this.items}"
              .active-key="${this.activeKey}"
              aria-label="${this.ariaLabel || null}"
              @select="${this.onSelect}"
            ></ce-menu>
          </div>
        </div>
        <div part="center" class="ce-navbar-center-part">
          <slot name="center"></slot>
        </div>
        <div part="right" class="ce-navbar-right-part">
          <slot name="right"></slot>
        </div>
      </div>
    </div>
    `;
  }

  onSelect(arg: Record<string, any>) {
    this.emit("select", arg);
    dispatchNativeFallback(this, "select", arg);
  }
}
