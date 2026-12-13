import { CompElem, css, csscope, Csscope, prop, tag, watch } from "compelem";
import { isNumeric } from "myfx";
/**
 * 布局容器 - 侧边
 *
 * @author holyhigh2
 */
@tag('ce-aside')
export class Aside extends CompElem<null> {
  @prop({ type: [String, Number] }) width: string | number

  @csscope(Csscope.HOST)
  static get hostCss() {
    return css`
      ce-aside{
        display: flex;
        flex-shrink:0;
        min-width: var(--ce-space-4);
        text-align: center;
        flex-direction: column;
        transition: width var(--ce-aside-transition-duration, 0s) var(--ce-aside-transition-timing-function, ease);
      }  
    `;
  }

  /////////////////////////////////// watches
  // immediate: 初始 attribute 传入的 width 需要在 init 阶段生效（非 immediate 的 watch 仅响应运行时变更）
  @watch('width', { immediate: true })
  watchWidth(nv: string | number) {
    let w = nv ?? 'auto'
    this.style.width = isNumeric(w) ? w + 'px' : w
  }
  //////////////////////////////////// lifecycles

  //////////////////////////////////// methods
}
