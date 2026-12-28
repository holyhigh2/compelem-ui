import { CompElem, csscope, Csscope, tag } from "compelem";
import style from "./item.scss?tmpl";

/**
 * 菜单项（插槽写法）。
 *
 * 它本身不渲染任何东西，只是「一条数据的声明」：父级 `ce-menu` 读取它的属性与
 * 子元素，生成菜单行。等价于往 `items` 数组里写一个对象，二选一即可。
 *
 * 属性与 `items` 字段一一对应：
 *  - `text`（省略时取元素文本）、`key`、`icon`、`hot-key`（如 `ctrl+n`）、
 *    `description`、`disabled`、`separate`、`check-mode`（radio/checkbox）、
 *    `checked`；分组标题用 `section`。
 *  - 子菜单写成**嵌套的 `ce-menu`**，它下面继续放 `ce-menu-item`：
 *
 * @attrs
 *  text {string} 项文字，省略时取元素自身文本（不含子菜单文字）
 *  key {string|number} 稳定 key，选中态、`select` 事件与程序接口都靠它定位
 *  icon {string} 前置图标：内置图标名或单字符
 *  hotKey {string} 快捷键，如 "ctrl+n"，按 + 或空格拆成按键数组
 *  description {string} 第二行说明文字（纯文本）
 *  disabled {boolean} 置灰不可选
 *  separate {boolean} 分离式菜单项：整行点击执行默认动作，子菜单只由最右侧箭头按钮触发
 *  checkMode {string} radio / checkbox，声明为勾选项
 *  checked {boolean} 勾选初值
 *  section {boolean} 声明为分组标题行（不可交互）
 * @slots
 *  default() 子菜单：放一个嵌套的 ce-menu，其下继续用 ce-menu-item 描述下级条目
 * @author holyhigh2
 */
@tag("ce-menu-item")
export class MenuSlotItem extends CompElem<null> {
  @csscope(Csscope.HOST)
  static get hostCss() {
    return style;
  }
}
