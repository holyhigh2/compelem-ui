import { CompElem, csscope, Csscope, prop, tag } from "compelem";
import { AppearanceSize } from "../../../constants";
import style from "./style.scss?tmpl";
/**
 * 堆叠容器（Flex 排布）。
 *
 * 按 direction 把子项依次堆叠，并统一子项间距（gap）；
 * 方向、换行、交叉轴/主轴对齐都在组件内解决，宿主不用再手写 flex 与边距。
 *
 * 与 ce-spacer 的分工：ce-spacer 在「已有 flex 容器」里撑满剩余空间；
 * ce-stack 负责生成排布本身。
 *
 * @attrs
 *  direction {string} 堆叠方向，row(默认) / column
 *  size {string} 间距档位 xs–xl，对应 --ce-spacing-xxs…--ce-spacing-xl，默认 md
 *  wrap {boolean} 是否换行，默认 false
 *  align {string} 交叉轴对齐 start / center(默认) / end / baseline / stretch
 *  justify {string} 主轴对齐 start(默认) / center / end / between / around / evenly
 *
 * @cssvars
 *  --ce-stack-gap 覆盖间距（优先于 size），用于宿主按场景微调
 *
 * @slots
 *  - 需要排布的子项
 *
 * @author holyhigh2
 */
@tag('ce-stack')
export class Stack extends CompElem<null> {

  //////////////////////////////////// props
  @prop direction = 'row'
  @prop size: AppearanceSize = AppearanceSize.MD
  @prop({ type: Boolean }) wrap = false
  @prop align = 'center'
  @prop justify = 'start'

  @csscope(Csscope.HOST)
  static get hostCss() {
    return style;
  }
  /////////////////////////////////// watches
  //////////////////////////////////// lifecycles

  //////////////////////////////////// methods
}
