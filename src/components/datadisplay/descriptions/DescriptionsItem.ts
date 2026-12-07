import { classes, CompElem, csscope, Csscope, h, prop, tag, Template, watch } from "compelem";
import style from "./item.scss?tmpl";
/**
 * 详情描述项，配合 `ce-descriptions` 使用。
 *
 * @attrs
 *  label {string} 标签文本
 *  span {number} 占用的列数，默认 1
 *
 * @slots
 *  - 字段值
 *
 * @author holyhigh2
 */
@tag('ce-descriptions-item')
export class DescriptionsItem extends CompElem<null> {
  //////////////////////////////////// props
  @prop label = '';
  @prop span = 1;

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  /////////////////////////////////// watches
  @watch('span', { immediate: true })
  watchSpan() {
    this.applySpan();
  }

  //////////////////////////////////// lifecycles
  mounted(): void {
    this.applySpan();
  }

  //////////////////////////////////// methods
  /** 跨列直接落到宿主：宿主本身就是父级 grid 的子项，不需要父级再算 */
  private applySpan(): void {
    const span = Math.max(1, Math.floor(Number(this.span) || 1));
    this.style.gridColumn = `span ${span}`;
  }

  //////////////////////////////////// render
  render(): Template {
    return h`
      <div class="ce-desc-item" part="item">
        <div class="ce-desc-item__label" part="label" ${classes({ 'is-empty': !this.label })}>
          <span class="ce-desc-item__text">${this.label}</span><span class="ce-desc-item__colon">：</span>
        </div>
        <div class="ce-desc-item__value" part="value"><slot></slot></div>
      </div>
    `;
  }
}

