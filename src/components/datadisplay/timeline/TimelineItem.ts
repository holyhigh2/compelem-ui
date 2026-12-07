import { classes, CompElem, csscope, Csscope, h, prop, state, styles, tag, Template } from "compelem";
import style from "./style.scss?tmpl";

/**
 * 时间轴节点，必须放在 ce-timeline 内使用。
 *
 * @attrs
 *  title {string} 节点标题
 *  time {string} 时间文案
 *  color {string} 节点圆点颜色，任意合法 CSS 颜色；为空时使用主题强调色
 *  pending {boolean} 待办态：空心圆点 + 虚线连接线，默认 false
 *  hollow {boolean} 空心圆点，默认 false
 *  side {string} 内容所在侧：left（默认）/ right；由 ce-timeline 的 mode 下发
 *  alternate {boolean} 交替布局；由 ce-timeline 的 mode 下发
 *  reverse {boolean} 倒序排列，连接线指向上方；由 ce-timeline 下发
 *  last {boolean} 是否为末节点，末节点不绘制连接线；由 ce-timeline 下发
 * @slots
 *  - 节点内容
 *  dot 自定义圆点内容，提供后替换默认圆点
 * @parts
 *  item 节点根元素、dot 圆点、tail 连接线、body 内容区
 *
 * @author holyhigh2
 */
@tag('ce-timeline-item')
export class TimelineItem extends CompElem<null> {
  @prop title = '';
  @prop time = '';
  @prop color = '';
  @prop pending = false;
  @prop hollow = false;
  @prop side = 'left';
  @prop alternate = false;
  @prop reverse = false;
  @prop last = false;

  /** dot 槽是否有自定义内容 */
  @state hasDot = false;

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  slotChange(slot: HTMLSlotElement, name: string): void {
    if (name !== 'dot') return;
    this.hasDot = slot.assignedNodes({ flatten: true }).length > 0;
  }

  private get dotStyle(): Record<string, string> {
    return this.color ? { '--ce-timeline-dot': this.color } : {};
  }

  render(): Template {
    return h`
      <div class="ce-timeline-item" part="item" ${classes({ 'is-left': this.side !== 'right', 'is-right': this.side === 'right', 'is-alternate': this.alternate, 'is-reverse': this.reverse, 'is-last': this.last, 'is-pending': this.pending, 'is-hollow': this.hollow, 'is-custom-dot': this.hasDot })} ${styles(this.dotStyle)}>
        <div class="ce-timeline-item__tail" part="tail"></div>
        <div class="ce-timeline-item__dot" part="dot">
          <span class="ce-timeline-item__dot-core"></span>
          <slot name="dot"></slot>
        </div>
        <div class="ce-timeline-item__body" part="body">
          <div class="ce-timeline-item__head" ${classes({ 'is-empty': !this.title && !this.time })}>
            <span class="ce-timeline-item__title">${this.title}</span>
            <span class="ce-timeline-item__time">${this.time}</span>
          </div>
          <div class="ce-timeline-item__content"><slot></slot></div>
        </div>
      </div>
    `;
  }
}
