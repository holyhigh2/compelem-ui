import { classes, CompElem, csscope, Csscope, emits, forEach, h, ifTrue, prop, state, tag, Template } from "compelem";
import { ChevronLeft } from "../../../icons/defs/ChevronLeft";
import { ChevronRight } from "../../../icons/defs/ChevronRight";
import { t } from "../../../locale";
import style from "./style.scss?tmpl";

export interface TransferItem {
  value: string;
  label: string;
  disabled?: boolean;
}

/**
 * 穿梭框：左右两栏展示未选中 / 已选中项，支持批量移动、搜索、全选与双击单项穿梭。
 *
 * @attrs
 *  data {array} 候选项，元素形如 {value, label, disabled}
 *  value {array} 已选 value 列表，model 属性
 *  leftTitle {string} 左栏标题，默认「待选择」
 *  rightTitle {string} 右栏标题，默认「已选择」
 *  moveOnDblclick {boolean} 双击列表项时移到对面栏，默认 true
 *  filterable {boolean} 是否显示搜索框，默认 false
 *  showSelectAll {boolean} 是否显示全选，默认 true
 *
 * @events
 *  change({value}) 移动完成时触发
 *  update:value 已选列表变化
 *
 * @parts
 *  root 根节点、panel 左右栏、head 栏头、search 搜索框、item 列表项、empty 空态、actions 操作区
 *
 * @author holyhigh2
 */
@emits('change', 'update:value')
@tag('ce-transfer')
export class Transfer extends CompElem<null> {
  @prop({ type: Array, attribute: false }) data: TransferItem[] = [];
  @prop({ type: Array, model: true }) value: string[] = [];
  @prop leftTitle = '';
  @prop rightTitle = '';
  @prop moveOnDblclick = true;
  @prop filterable = false;
  @prop showSelectAll = true;

  @state leftChecked: string[] = [];
  @state rightChecked: string[] = [];
  @state leftQuery = '';
  @state rightQuery = '';

  @csscope(Csscope.INNER)
  static get css() {
    return [style];
  }

  private get selected(): Set<string> {
    return new Set(this.value ?? []);
  }

  private get leftItems(): TransferItem[] {
    const selected = this.selected;
    return (this.data ?? []).filter(item => !selected.has(item.value));
  }

  private get rightItems(): TransferItem[] {
    const selected = this.selected;
    return (this.data ?? []).filter(item => selected.has(item.value));
  }

  /** 按搜索词过滤；匹配 label 与 value，大小写不敏感 */
  private static match(item: TransferItem, query: string): boolean {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return true;
    return `${item.label}${item.value}`.toLowerCase().includes(keyword);
  }

  private get leftVisible(): TransferItem[] {
    return this.leftItems.filter(item => Transfer.match(item, this.leftQuery));
  }

  private get rightVisible(): TransferItem[] {
    return this.rightItems.filter(item => Transfer.match(item, this.rightQuery));
  }

  private itemsOf(side: 'left' | 'right'): TransferItem[] {
    return side === 'left' ? this.leftItems : this.rightItems;
  }

  private visibleOf(side: 'left' | 'right'): TransferItem[] {
    return side === 'left' ? this.leftVisible : this.rightVisible;
  }

  private checkedOf(side: 'left' | 'right'): string[] {
    return side === 'left' ? this.leftChecked : this.rightChecked;
  }

  private setChecked(side: 'left' | 'right', values: string[]): void {
    if (side === 'left') this.leftChecked = values;
    else this.rightChecked = values;
  }

  /**
   * 全选状态：候选集只算当前可见且未禁用的项，
   * 搜索后全选只作用于搜索结果，避免误选已被过滤掉的项。
   */
  private selectAllState(side: 'left' | 'right'): 'all' | 'some' | 'none' {
    const items = this.visibleOf(side).filter(item => !item.disabled);
    if (!items.length) return 'none';
    const checked = new Set(this.checkedOf(side));
    const hit = items.filter(item => checked.has(item.value)).length;
    if (hit === 0) return 'none';
    return hit === items.length ? 'all' : 'some';
  }

  private toggleAll(side: 'left' | 'right', checked: boolean): void {
    const items = this.visibleOf(side).filter(item => !item.disabled);
    const visibleValues = new Set(items.map(item => item.value));
    const rest = this.checkedOf(side).filter(value => !visibleValues.has(value));
    this.setChecked(side, checked ? [...rest, ...items.map(item => item.value)] : rest);
  }

  private onLeftCheck(e: Event): void {
    this.onCheck('left', e);
  }

  private onRightCheck(e: Event): void {
    this.onCheck('right', e);
  }

  /**
   * 勾选态同步。ce-checkbox 的 change 走组件事件总线，回调拿到的是
   * `{value, checked, target}` 负载本身；原生事件模式下同一份负载在 detail 里。
   */
  private onCheck(side: 'left' | 'right', payload: any): void {
    const data = payload?.detail ?? payload ?? {};
    const item = this.itemsOf(side).find(entry => entry.value === data.value);
    if (item) this.toggle(side, item, !!data.checked);
  }

  private get leftCountText(): string {
    return `${this.leftChecked.length}/${this.leftItems.length}`;
  }

  private get rightCountText(): string {
    return `${this.rightChecked.length}/${this.rightItems.length}`;
  }

  private get leftEmptyText(): string {
    return this.leftItems.length === 0 ? t('transfer.empty') : t('transfer.emptyFiltered');
  }

  private get rightEmptyText(): string {
    return this.rightItems.length === 0 ? t('transfer.empty') : t('transfer.emptyFiltered');
  }

  private get leftAllState(): string {
    return this.selectAllState('left');
  }

  private get rightAllState(): string {
    return this.selectAllState('right');
  }

  private get leftTitleText(): string {
    return this.leftTitle || t('transfer.leftTitle');
  }

  private get rightTitleText(): string {
    return this.rightTitle || t('transfer.rightTitle');
  }

  private setQuery(side: 'left' | 'right', value: string): void {
    if (side === 'left') this.leftQuery = value;
    else this.rightQuery = value;
  }

  private onAllCheck(side: 'left' | 'right', payload: any): void {
    const data = payload?.detail ?? payload ?? {};
    this.toggleAll(side, !!data.checked);
  }

  /** 双击单项：移到对面栏并清掉该项的勾选态 */
  private onDblclick(side: 'left' | 'right', item: TransferItem): void {
    if (!this.moveOnDblclick || item.disabled) return;
    const values = this.value ?? [];
    this.setChecked(side, this.checkedOf(side).filter(v => v !== item.value));
    if (side === 'left') {
      if (!values.includes(item.value)) this.#commit([...values, item.value]);
    } else {
      this.#commit(values.filter(v => v !== item.value));
    }
  }

  private toggle(side: 'left' | 'right', item: TransferItem, checked: boolean): void {
    if (item.disabled) return;
    const current = this.checkedOf(side);
    this.setChecked(side, checked ? [...current, item.value] : current.filter(v => v !== item.value));
  }

  moveRight(): void {
    const values = this.value ?? [];
    const next = [...values, ...this.leftChecked.filter(v => !values.includes(v))];
    this.leftChecked = [];
    this.#commit(next);
  }

  moveLeft(): void {
    const remove = new Set(this.rightChecked);
    const next = (this.value ?? []).filter(v => !remove.has(v));
    this.rightChecked = [];
    this.#commit(next);
  }

  #commit(next: string[]): void {
    this.updateProps({ value: next });
    this.emit('update:value', { value: next });
    this.emit('change', { value: next });
  }

  private onLeftInput(e: Event): void {
    this.setQuery('left', (e.target as HTMLInputElement).value);
  }

  private onRightInput(e: Event): void {
    this.setQuery('right', (e.target as HTMLInputElement).value);
  }

  private onLeftAllCheck(e: any): void {
    this.onAllCheck('left', e);
  }

  private onRightAllCheck(e: any): void {
    this.onAllCheck('right', e);
  }

  render(): Template {
    return h`
      <div class="ce-transfer" part="root">
        <div class="ce-transfer__panel" part="panel">
          <div class="ce-transfer__head" part="head">
            <span class="ce-transfer__title">${this.leftTitleText}</span>
            <span class="ce-transfer__count">${this.leftCountText}</span>
          </div>
          ${ifTrue(this.filterable, () => h`
            <div class="ce-transfer__search" part="search">
              <input type="search" placeholder="${t('transfer.search')}" aria-label="${this.leftTitleText}" @input="${this.onLeftInput.bind(this)}">
            </div>
          `)}
          ${ifTrue(this.showSelectAll && this.leftItems.length > 0, () => h`
            <div class="ce-transfer__all">
              <ce-checkbox ?checked="${this.leftAllState === 'all'}" ?indeterminate="${this.leftAllState === 'some'}" @change="${this.onLeftAllCheck.bind(this)}">${t('transfer.selectAll')}</ce-checkbox>
            </div>
          `)}
          <div class="ce-transfer__list" role="listbox" aria-multiselectable="true" aria-label="${this.leftTitleText}">
            ${ifTrue(!this.leftVisible.length, () => h`<div class="ce-transfer__empty" part="empty">${this.leftEmptyText}</div>`)}
            ${forEach(this.leftVisible, (item: TransferItem) => item.value, (item: TransferItem) => h`
              <div class="ce-transfer__item" part="item" data-value="${item.value}" ${classes({ 'is-disabled': !!item.disabled })} role="option" aria-selected="${this.leftChecked.includes(item.value)}" @dblclick="${() => this.onDblclick('left', item)}">
                <ce-checkbox value="${item.value}" ?checked="${this.leftChecked.includes(item.value)}" ?disabled="${!!item.disabled}" @change="${this.onLeftCheck.bind(this)}">${item.label}</ce-checkbox>
              </div>
            `)}
          </div>
        </div>
        <div class="ce-transfer__actions" part="actions">
          <button type="button" ?disabled="${!this.leftChecked.length}" aria-label="${t('transfer.moveRight')}" @click="${() => this.moveRight()}"><ce-icon .svg="${ChevronRight}"></ce-icon></button>
          <button type="button" ?disabled="${!this.rightChecked.length}" aria-label="${t('transfer.moveLeft')}" @click="${() => this.moveLeft()}"><ce-icon .svg="${ChevronLeft}"></ce-icon></button>
        </div>
        <div class="ce-transfer__panel" part="panel">
          <div class="ce-transfer__head" part="head">
            <span class="ce-transfer__title">${this.rightTitleText}</span>
            <span class="ce-transfer__count">${this.rightCountText}</span>
          </div>
          ${ifTrue(this.filterable, () => h`
            <div class="ce-transfer__search" part="search">
              <input type="search" placeholder="${t('transfer.search')}" aria-label="${this.rightTitleText}" @input="${this.onRightInput.bind(this)}">
            </div>
          `)}
          ${ifTrue(this.showSelectAll && this.rightItems.length > 0, () => h`
            <div class="ce-transfer__all">
              <ce-checkbox ?checked="${this.rightAllState === 'all'}" ?indeterminate="${this.rightAllState === 'some'}" @change="${this.onRightAllCheck.bind(this)}">${t('transfer.selectAll')}</ce-checkbox>
            </div>
          `)}
          <div class="ce-transfer__list" role="listbox" aria-multiselectable="true" aria-label="${this.rightTitleText}">
            ${ifTrue(!this.rightVisible.length, () => h`<div class="ce-transfer__empty" part="empty">${this.rightEmptyText}</div>`)}
            ${forEach(this.rightVisible, (item: TransferItem) => item.value, (item: TransferItem) => h`
              <div class="ce-transfer__item" part="item" data-value="${item.value}" ${classes({ 'is-disabled': !!item.disabled })} role="option" aria-selected="${this.rightChecked.includes(item.value)}" @dblclick="${() => this.onDblclick('right', item)}">
                <ce-checkbox value="${item.value}" ?checked="${this.rightChecked.includes(item.value)}" ?disabled="${!!item.disabled}" @change="${this.onRightCheck.bind(this)}">${item.label}</ce-checkbox>
              </div>
            `)}
          </div>
        </div>
      </div>
    `;
  }
}
