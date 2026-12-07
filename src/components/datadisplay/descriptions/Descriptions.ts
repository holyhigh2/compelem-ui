import { CompElem, csscope, Csscope, h, prop, tag, Template, watch } from "compelem";
import { AppearanceSize } from "../../../constants";
import style from "./style.scss?tmpl";
/**
 * 详情描述列表。
 *
 * 用于详情页/抽屉/卡片里的「标签 + 值」成组展示：父组件只负责列数与风格，
 * 每个字段由 `ce-descriptions-item` 声明 label 与 span，值走默认插槽。
 *
 * 与 ce-table 的分工：table 是数据集合（多行多列、排序分页），
 * descriptions 是单条实体的字段清单，不承担行列操作。
 *
 * @attrs
 *  column {number} 列数，默认 3；窄屏（<640px）自动降为 1 列
 *  bordered {boolean} 是否使用带边框的单元格样式，默认 false
 *  size {string} 尺寸档位 sm / md / lg，默认 md
 *  colon {boolean} 是否在标签后追加冒号，默认 true（bordered 模式下始终不显示）
 *  label-width {string} 标签列宽度（如 6em / 96px），为空时按内容自适应
 *  label-align {string} 标签文字对齐 left / right，默认 left；右对齐配合 label-width 才能让冒号落在一条竖线上，bordered 模式下不生效
 *
 * @cssvars
 *  --ce-desc-column 列数（column 属性的落地变量）
 *
 * @slots
 *  - 一组 ce-descriptions-item
 *
 * @author holyhigh2
 */
@tag('ce-descriptions')
export class Descriptions extends CompElem<null> {
  //////////////////////////////////// props
  @prop column = 3;
  @prop({ type: Boolean }) bordered = false;
  @prop size: AppearanceSize = AppearanceSize.MD;
  @prop({ type: Boolean }) colon = true;
  @prop({ type: String }) labelWidth = '';
  @prop({ type: String }) labelAlign = 'left';

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  /////////////////////////////////// watches
  @watch('column', { immediate: true })
  watchColumn(nv: any) {
    const column = Math.max(1, Number(nv) || 1);
    this.style.setProperty('--ce-desc-column', String(column));
  }

  @watch('bordered', { immediate: true })
  watchBordered(nv: any) {
    this.toggleAttribute('bordered', !!nv);
    this.syncItems();
  }

  @watch('size', { immediate: true })
  watchSize(nv: any) {
    this.setAttribute('size', String(nv || AppearanceSize.MD));
    this.syncItems();
  }

  @watch('colon', { immediate: true })
  watchColon(nv: any) {
    this.toggleAttribute('no-colon', !nv);
    this.syncItems();
  }

  @watch('labelWidth', { immediate: true })
  watchLabelWidth() {
    this.syncItems();
  }

  @watch('labelAlign', { immediate: true })
  watchLabelAlign() {
    this.syncItems();
  }

  //////////////////////////////////// lifecycles
  mounted(): void {
    this.syncItems();
  }

  afterUpdate(): void {
    this.syncItems();
  }

  /** 子项是运行期才插入的（异步数据渲染常见），插槽变化后要重新下发风格 */
  slotChange(_slot: HTMLSlotElement, name: string): void {
    if (!name) this.syncItems();
  }

  //////////////////////////////////// methods
  /** 子项不感知父级状态，由父级在每次落盘后把风格下推（与 ce-list / ce-tabs 同一套做法） */
  private syncItems(): void {
    const items = this.querySelectorAll('ce-descriptions-item');
    items.forEach((el) => {
      const item = el as HTMLElement;
      item.toggleAttribute('bordered', this.bordered);
      item.setAttribute('size', String(this.size || AppearanceSize.MD));
      item.toggleAttribute('no-colon', !this.colon);
      item.setAttribute('label-align', this.labelAlign === 'right' ? 'right' : 'left');
      if (this.labelWidth) item.style.setProperty('--ce-desc-label-width', this.labelWidth);
      else item.style.removeProperty('--ce-desc-label-width');
    });
  }

  //////////////////////////////////// render
  render(): Template {
    return h`
      <div class="ce-descriptions" part="root">
        <div class="ce-descriptions__body" part="body">
          <slot></slot>
        </div>
      </div>
    `;
  }
}
