import { bind, classes, computed, csscope, Csscope, emits, forEach, h, ifElse, prop, query, QueryCache, show, state, tag, Template, watch } from "compelem";
import { find, isBlank, isNumeric, toString, trim } from "myfx";
import { ControlBox } from "../../../base/ControlBox";
import { ChevronDown } from "../../../icons/defs/ChevronDown";
import { PickerPanel, PickerOption } from "../../picker/picker-panel/PickerPanel";
import { computePopupRect } from "../../picker/picker-panel/position";
import { toPickerRows } from "../../picker/picker-panel/rows";
import { Input } from "../input/Input";
import formStyle from "../style.scss?tmpl";
import panelStyle from "../../picker/picker-panel/panel.scss?tmpl";
import style from "./style.scss?tmpl";

let seq = 0;

/**
 * 可输入、可过滤的组合框（combobox）
 *
 * 与 ce-select 的区别：**输入框本身可编辑**，输入即过滤候选；选中后回填 label。
 * 适用于「测点」这类候选多、名称是中文的场景。默认不允许自由文本（freeSolo=false），
 * 失焦时把未提交的输入还原为已选项的 label。
 *
 * 候选面板与 ce-select / ce-mentions 共用内核 `PickerPanel`：行渲染、索引、键盘、虚拟化
 * 都在内核里，本组件只负责值语义与输入框交互。面板留在宿主 shadow 内（`aria-activedescendant`
 * 才能被读屏解析），用 `position: fixed` 定位，不会被 `overflow: hidden` 的祖先裁切。
 *
 * @attrs
 *  data {array} 候选列表，格式 [{value,label,disabled}]，label 为显示/过滤文本
 *  filterable {boolean} 输入是否参与过滤，默认 true
 *  freeSolo {boolean} 是否允许提交不在候选里的自由文本，默认 false
 *  displayField {string} 选中后输入框显示哪个字段：label（名称，默认）/ value（代码）
 *  clearable {boolean} 是否可清除，默认 false
 *  loading {boolean} 加载中（显示占位、禁用输入）
 *  openOnFocus {boolean} 聚焦即展开候选，默认 true
 *  autoselect {boolean} 聚焦时全选文本（键入直接覆盖已选项），默认 true
 *  maxHeight {number|string} 候选面板最大高度，超出内部滚动，默认 30vh
 *  panelWidth {number|string} 候选面板宽度，不设置时与输入框等宽
 *  emptyText {string} 无匹配项时的提示，默认「无可选项」
 *  optionHeight {number} 候选行高，默认 32
 *  follow {boolean} 打开期间跟随触发元素滚动/窗口缩放重新定位，默认 true
 *  value model 属性，当前选中的值
 * @events
 *  change({value,label}) 选中/清除/自由文本提交时触发
 *  input({value}) 输入框文本变化时触发（可用于远程搜索）
 *  open() 候选面板展开
 *  close() 候选面板关闭
 *  clear() 清除已选项
 *
 * @author holyhigh2
 */
@emits('change', 'input', 'open', 'close', 'clear', 'update:value')
@tag("ce-combobox")
export class Combobox extends ControlBox {
  @query('ce-input', QueryCache.ONCE)
  input: Input;

  //////////////////////////////////// props
  @prop({ type: Array }) data: Array<Record<string, any>> = [];
  @prop({ type: [String, Array, Number], model: true }) value: any = '';
  @prop filterable = true;
  @prop freeSolo = false;
  @prop displayField = 'label';
  @prop loading = false;
  @prop openOnFocus = true;
  @prop autoselect = true;
  @prop maxHeight = '30vh';
  @prop({ type: [Number, String] }) panelWidth: number | string = '';
  @prop emptyText = '无可选项';
  @prop follow = true;
  @prop({ type: Number }) optionHeight = 32;

  //////////////////////////////////// state
  @state opened = false;
  /** 输入框当前显示文本（选中项 label / 用户键入文本） */
  @state displayText = '';
  /** 当前过滤词：仅在输入态生效，选中/关闭后清空 */
  @state filterText = '';
  /** 打开时的触发框宽度（面板与输入框等宽） */
  @state __triggerWidth = 0;
  /** 面板 fixed 定位的内联样式 */
  @state popupStyle = '';

  /** 候选面板内核：行模型、索引、键盘、虚拟化窗口都由它负责 */
  readonly panel = new PickerPanel({
    idPrefix: `ce-combobox-${++seq}`,
    requestUpdate: () => this.forceUpdate(),
  });

  @csscope(Csscope.INNER)
  static get css() {
    return [formStyle, style, panelStyle];
  }

  //////////////////////////////////// computed
  /**
   * 过滤后的候选。故意不用 `@computed`：`onInput` 里设置 `filterText` 后要立刻读到新结果同步面板，
   * computed 的缓存到下一帧才失效，面板会落后一次输入。
   */
  get filteredData(): Array<Record<string, any>> {
    const list = this.data || [];
    const kw = trim(this.filterText);
    if (!this.filterable || !kw) return list;
    const lower = kw.toLowerCase();
    return list.filter((d: any) =>
      toString(d?.label ?? '').toLowerCase().includes(lower) ||
      toString(d?.value ?? '').toLowerCase().includes(lower)
    );
  }

  @computed
  get panelWidthCss(): string {
    if (!isBlank(this.panelWidth)) {
      return isNumeric(this.panelWidth) ? `${this.panelWidth}px` : toString(this.panelWidth);
    }
    return this.__triggerWidth > 0 ? `${this.__triggerWidth}px` : '';
  }

  /**
   * 面板行（带 option id），模板直接消费。
   * 同样不用 `@computed`：`panel.window` 是内核的普通字段，computed 追踪不到它的变化，
   * 过滤/滚动后会一直返回旧窗口。
   */
  get panelRows(): any[] {
    return this.panel.window.map(row => row.type === 'group'
      ? { key: row.key, group: row.label, gid: this.panel.groupId(row.key), id: '', index: -1, option: null }
      : {
        key: row.key,
        group: '',
        gid: '',
        id: this.panel.optionId(row.index as number),
        index: row.index as number,
        option: row.option,
      });
  }

  /** maxHeight 归一成像素：30vh / '20rem' / 240 都能算 */
  get maxHeightPx(): number {
    const raw: any = this.maxHeight;
    if (typeof raw === 'number') return raw;
    const text = String(raw ?? '').trim();
    const num = parseFloat(text);
    if (isNaN(num)) return 256;
    if (text.endsWith('vh')) return (num / 100) * (window.innerHeight || 768);
    if (text.endsWith('vw')) return (num / 100) * (window.innerWidth || 1024);
    if (text.endsWith('rem')) {
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize || '16') || 16;
      return num * root;
    }
    return num;
  }

  /** combobox 语义透传到 ce-input 内部的原生 input */
  get __comboboxAria(): any {
    return {
      role: 'combobox',
      'aria-haspopup': 'listbox',
      'aria-expanded': String(this.opened),
      'aria-controls': this.opened ? this.panel.panelId : null,
      'aria-activedescendant': this.opened ? this.panel.activeId || null : null,
      'aria-autocomplete': this.filterable ? 'list' : null,
    };
  }

  /////////////////////////////////// watches
  @watch('value')
  watchValue(nv: any) {
    this.displayText = this.displayOf(nv);
    this.filterText = '';
    this.syncPanel();
  }

  @watch('data', { deep: true })
  watchData() {
    // 候选异步到达（先绑定、后加载）时回填；输入中不打断用户
    if (!this.opened) this.displayText = this.displayOf(this.value);
    this.syncPanel();
  }

  @watch('optionHeight')
  @watch('maxHeight')
  watchMetrics() {
    this.syncPanel();
  }

  //////////////////////////////////// lifecycles
  mounted(): void {
    this.displayText = this.displayOf(this.value);
    this.syncPanel();
  }

  disconnectedCallback(): void {
    this.unbindPanel();
    super.disconnectedCallback();
  }

  render(): Template {
    return h`
      <div class="ce-combobox" ${classes({ 'is-disabled': this.disabled, 'is-open': this.opened })}>
        <ce-input
          inside
          ?clearable="${this.clearable}"
          ?autoselect="${this.autoselect}"
          ?disabled="${this.disabled || this.loading}"
          style="--ce-disabled-opacity: 1"
          ?readonly="${this.readonly}"
          .value="${this.displayText}"
          placeholder="${toString(this.placeholder)}"
          ${bind({
            appearance: this.appearance,
            color: this.color,
            size: this.size,
            round: this.round,
            label: this.label,
            required: this.required,
            error: this.error,
            errorMessage: this.errorMessage,
            hint: this.hint,
            hideHint: this.hideHint,
            ...this.__comboboxAria,
          })}
          @input="${this.onInput}"
          @mousedown="${this.onMousedown}"
          @focus="${this.onFocus}"
          @blur="${this.onBlur}"
          @clear="${this.onClear}"
          @keydown="${this.onKeydown}"
        >
          <ce-icon
            slot="append"
            class="ce-combobox-caret"
            .svg="${ChevronDown}"
            ${show(!this.loading && this.showAppendIcon(this.value))}
            @mousedown.stop="${this.togglePanel}"
          ></ce-icon>
        </ce-input>
        ${ifElse(this.opened, () => h`
          <div
            id="${this.panel.panelId}"
            class="ce-picker-panel ce-combobox-panel"
            part="panel"
            role="listbox"
            style="${this.popupStyle}"
          >
            ${ifElse(this.loading, () => h`
              <div class="ce-picker-panel__hint">加载中…</div>
            `, () => h`
              ${ifElse(this.panel.rows.length < 1, () => h`
                <div class="ce-picker-panel__hint">${this.emptyText}</div>
              `, () => h`
                <div class="ce-picker-panel__viewport" @scroll="${this.onPanelScroll}">
                  <div class="ce-picker-panel__spacer" style="height:${this.panel.contentHeight}px">
                    <div class="ce-picker-panel__window" style="top:${this.panel.padTop}px">
                      ${forEach(this.panelRows, (r: any) => r.key, (r: any) => h`
                        ${ifElse(!!r.group, () => h`
                          <div class="ce-picker-group" role="group" aria-labelledby="${r.gid}">
                            <span class="ce-picker-group__label" id="${r.gid}">${r.group}</span>
                          </div>
                        `, () => h`
                          <div
                            class="ce-picker-option"
                            part="option"
                            id="${r.id}"
                            role="option"
                            aria-selected="${this.isSelected(r.option.value) ? 'true' : 'false'}"
                            aria-disabled="${r.option.disabled ? 'true' : 'false'}"
                            ${classes({
                              'is-active': r.index === this.panel.activeIndex,
                              'is-selected': this.isSelected(r.option.value),
                              'is-disabled': !!r.option.disabled,
                            })}
                            @mouseenter="${() => this.onHover(r.index)}"
                            @mousedown.prevent
                            @click="${() => this.selectOption(r.option)}"
                          >
                            <span class="ce-picker-option__label">${toString(r.option.label)}</span>
                          </div>
                        `)}
                      `)}
                    </div>
                  </div>
                </div>
              `)}
            `)}
          </div>
        `, () => h``)}
      </div>
    `;
  }

  //////////////////////////////////// methods
  /** 值 → 显示文本：候选里有就用 label，否则回退原文 */
  labelOf(v: any): string {
    if (isBlank(v)) return '';
    const hit = find(this.data || [], (d: any) => d?.value == v);
    return hit ? toString(hit.label ?? hit.value) : toString(v);
  }

  /** 值 → 输入框文本：displayField='value' 时显示代码，否则显示名称 */
  displayOf(v: any): string {
    if (isBlank(v)) return '';
    if (this.displayField === 'value') return toString(v);
    return this.labelOf(v);
  }

  isSelected(value: any): boolean {
    return !isBlank(this.value) && toString(this.value) === toString(value);
  }

  /** 面板行与虚拟化参数同步；数据、过滤词、行高、面板高度变化都要走这里 */
  syncPanel(): void {
    const rowHeight = Math.max(16, Number(this.optionHeight) || 32);
    this.panel.setVirtual({
      rowHeight,
      viewportHeight: this.maxHeightPx,
      overscan: 2,
    });
    this.panel.setRows(toPickerRows(this.filteredData));
    this.forceUpdate();
  }

  /** 面板 fixed 定位：宽度跟随输入框，空间不足时翻到上方 */
  placePanel(): void {
    const anchor = (this.input as any)?.getBoundingClientRect?.();
    if (!anchor) return;
    const rect = computePopupRect(anchor, {
      maxHeight: this.maxHeightPx,
      minWidth: 120,
      matchWidth: isBlank(this.panelWidth),
      width: isBlank(this.panelWidth) ? undefined : (isNumeric(this.panelWidth) ? Number(this.panelWidth) : undefined),
    });
    this.popupStyle = [
      'position:fixed',
      `left:${Math.round(rect.left)}px`,
      `top:${Math.round(rect.top)}px`,
      `max-height:${Math.round(rect.maxHeight)}px`,
      `width:${this.panelWidthCss || Math.round(rect.width) + 'px'}`,
      `--ce-picker-row-height:${Math.max(16, Number(this.optionHeight) || 32)}px`,
    ].join(';');
  }

  showPanel(): void {
    if (this.opened || this.disabled || this.readonly) return;
    this.__triggerWidth = this.getBoundingClientRect().width;
    this.filterText = '';
    this.syncPanel();
    // 打开时高亮当前值所在项，没有就落到首项（activedescendant 不能悬空）
    const hit = this.panel.items.findIndex((item: PickerOption) => item.value == this.value);
    if (hit >= 0) this.panel.activeIndex = hit;
    else this.panel.first();
    this.placePanel();
    this.opened = true;
    this.emit('open');
    this.nextTick(() => {
      this.placePanel();
      this.panel.syncScroll(this.viewportEl);
      if (this.follow) {
        window.addEventListener('scroll', this.onViewportChange, true);
        window.addEventListener('resize', this.onViewportChange);
      }
      document.addEventListener('pointerdown', this.onDocPointerDown, true);
    });
  }

  hidePanel(): void {
    if (!this.opened) return;
    this.opened = false;
    this.filterText = '';
    this.unbindPanel();
    this.emit('close');
  }

  unbindPanel(): void {
    window.removeEventListener('scroll', this.onViewportChange, true);
    window.removeEventListener('resize', this.onViewportChange);
    document.removeEventListener('pointerdown', this.onDocPointerDown, true);
  }

  get viewportEl(): HTMLElement | null {
    return (this.renderRoot?.querySelector('.ce-picker-panel__viewport') as HTMLElement) ?? null;
  }

  onDocPointerDown = (e: PointerEvent): void => {
    if (e.composedPath().includes(this)) return;
    this.hidePanel();
  };

  onViewportChange = (): void => {
    if (!this.opened) return;
    this.placePanel();
    this.forceUpdate();
  };

  onPanelScroll(e: Event): void {
    const el = e.target as HTMLElement;
    this.panel.onScroll(el?.scrollTop ?? 0);
  }

  onHover(index: number): void {
    if (index < 0 || index === this.panel.activeIndex) return;
    const item = this.panel.items[index];
    if (!item || item.disabled) return;
    this.panel.activeIndex = index;
    this.forceUpdate();
  }

  /** 放弃未提交的输入，恢复为已选项 */
  private revertText(): void {
    this.filterText = '';
    this.displayText = this.displayOf(this.value);
    this.syncPanel();
  }

  private selectOption(d: any): void {
    if (!d || d.disabled) return;
    const ov = this.value;
    const label = toString(d.label ?? d.value ?? '');
    this.filterText = '';
    this.displayText = this.displayOf(d.value);
    this.value = d.value;
    this.hidePanel();
    if (ov != d.value) this.emit('change', { value: d.value, label });
  }

  /** 失焦提交自由文本（freeSolo）或回填已选项 */
  private commitText(force?: boolean): void {
    const text = toString(this.displayText ?? '');
    const shown = this.displayOf(this.value);
    if (!this.freeSolo) {
      this.displayText = shown;
      return;
    }
    if (!force && text === shown) return;
    const hit = find(this.data || [], (d: any) => toString(d?.label) === text || toString(d?.value) === text);
    const v = hit ? hit.value : text;
    const ov = this.value;
    this.displayText = hit ? this.displayOf(hit.value) : text;
    this.filterText = '';
    this.value = v;
    const label = hit ? toString(hit.label ?? hit.value) : text;
    if (ov != v) this.emit('change', { value: v, label });
  }

  //////////////////////////////////// events
  private onInput(obj: Record<string, any>): void {
    const v = toString(obj?.value ?? '');
    this.displayText = v;
    if (!this.opened) this.showPanel();
    if (this.filterable) this.filterText = v;
    // 过滤后重新定位到首项（无匹配则清空高亮）
    this.syncPanel();
    if (!this.panel.first()) this.panel.activeIndex = -1;
    this.panel.syncScroll(this.viewportEl);
    this.forceUpdate();
    this.emit('input', { value: v });
  }

  private onFocus(): void {
    if (!this.openOnFocus) return;
    this.showPanel();
  }

  /**
   * 点击触发框（已聚焦时不会再触发 focus）也要能再次展开：
   * 面板被「点击外部」关掉后，焦点仍在输入框里，只靠 focus 无法重开。
   */
  private onMousedown(e: MouseEvent): void {
    if (e?.button !== 0) return;
    if (this.disabled || this.readonly || this.loading) return;
    if (!this.opened) this.showPanel();
  }

  private onBlur(): void {
    this.commitText();
    this.filterText = '';
  }

  private onClear(): void {
    const ov = this.value;
    this.value = '';
    this.displayText = '';
    this.filterText = '';
    this.syncPanel();
    this.emit('clear');
    if (!isBlank(ov)) this.emit('change', { value: '', label: '' });
    this.input?.focus();
  }

  private onKeydown(obj: Record<string, any>): void {
    const ev: KeyboardEvent = obj?.event;
    if (!ev) return;
    // 输入法组合期间方向键/回车属于候选词操作，不能驱动面板
    if (ev.isComposing || (ev as any).keyCode === 229) return;

    if (!this.opened) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Enter') {
        if (ev.key === 'Enter' && !this.freeSolo) return;
        ev.preventDefault();
        this.showPanel();
        return;
      }
      if (ev.key === 'Escape' || ev.key === 'Tab') {
        this.revertText();
      }
      return;
    }

    const handled = this.panel.handleKey(ev, {
      onSelect: (item: PickerOption) => this.selectOption(item),
      onClose: (reason) => {
        if (reason === 'escape') this.revertText();
        else this.revertText();
        this.hidePanel();
      },
    });
    if (handled) {
      // 键盘移动后把内核的 scrollTop 落回滚动容器
      this.nextTick(() => this.panel.syncScroll(this.viewportEl));
      return;
    }

    // 没有可选项/没有高亮时，Enter 承担 freeSolo 提交
    if (ev.key === 'Enter') {
      if (this.freeSolo) {
        ev.preventDefault();
        this.commitText(true);
        this.hidePanel();
      }
      return;
    }
    if (ev.key === 'Escape' || ev.key === 'Tab') {
      this.revertText();
      this.hidePanel();
    }
  }

  togglePanel(): void {
    if (this.disabled || this.readonly || this.loading) return;
    if (this.opened) {
      if (this.freeSolo) this.commitText(true);
      else this.revertText();
      this.hidePanel();
    } else {
      this.input?.focus();
      this.showPanel();
    }
  }

  clear(): void {
    this.onClear();
  }

  /** 当前值对应项 */
  get selectedItem(): Record<string, any> | undefined {
    return find(this.data || [], (d: any) => d?.value == this.value);
  }

  /** 当前高亮项（键盘用；无高亮时返回 undefined） */
  get activeItem(): Record<string, any> | undefined {
    const item = this.panel.active;
    if (!item) return undefined;
    return find(this.data || [], (d: any) => d?.value == item.value);
  }

  /** 供外部（远程搜索）同步输入框文本 */
  setInputText(v: string): void {
    this.displayText = toString(v ?? '');
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ce-combobox': Combobox;
  }
}
