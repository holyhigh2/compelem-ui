import { classes, CompElem, csscope, Csscope, h, prop, tag, Template, watch } from "compelem";
import type { TimelineItem } from "./TimelineItem";
import style from "./style.scss?tmpl";

/**
 * 时间轴容器，按垂直顺序排列 ce-timeline-item。
 *
 * @attrs
 *  mode {string} 节点排列方式：left（默认，轴在左）/ right（轴在右）/ alternate（左右交替）
 *  reverse {boolean} 是否倒序排列，默认 false
 * @slots
 *  - 若干 ce-timeline-item
 * @parts
 *  root 时间轴根节点
 *
 * @author holyhigh2
 */
@tag('ce-timeline')
export class Timeline extends CompElem<null> {
  @prop mode = 'left';
  @prop reverse = false;

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  @watch('mode')
  watchMode(): void {
    this.#syncItems();
  }

  @watch('reverse')
  watchReverse(): void {
    this.#syncItems();
  }

  mounted(): void {
    this.#syncItems();
  }

  /**
   * 槽内容变化后把排列方式下发给各节点。
   * 节点在各自 shadow 内排版，看不到容器的 mode，只能由容器逐个写属性。
   */
  slotChange(): void {
    this.#syncItems();
  }

  #syncItems(): void {
    const items = [...this.children].filter(el => el.tagName === 'CE-TIMELINE-ITEM') as TimelineItem[];
    const alternate = this.mode === 'alternate';
    // 倒序时视觉上最后一项是 DOM 的第一项
    const lastIndex = this.reverse ? 0 : items.length - 1;
    items.forEach((item, i) => {
      item.alternate = alternate;
      item.side = alternate ? (i % 2 === 0 ? 'left' : 'right') : this.mode;
      item.reverse = this.reverse;
      item.last = i === lastIndex;
    });
  }

  render(): Template {
    return h`
      <div class="ce-timeline" part="root" ${classes({ 'is-reverse': this.reverse, 'is-alternate': this.mode === 'alternate' })}>
        <slot></slot>
      </div>
    `;
  }
}
