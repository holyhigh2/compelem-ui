import { classes, CompElem, csscope, Csscope, emits, forEach, h, ifTrue, prop, query, state, tag, Template, watch } from "compelem";
import { t } from "../../../locale";
import { PickerOption, PickerPanel } from "../../picker/picker-panel/PickerPanel";
import { computePopupRect, popupStyleText } from "../../picker/picker-panel/position";
import panelStyle from "../../picker/picker-panel/panel.scss?tmpl";
import style from "./style.scss?tmpl";

export interface MentionOption {
  value: string;
  label: string;
}

let seq = 0;

/**
 * @提及输入框：输入前缀后展示候选，键盘或鼠标选中后回填到文本中。
 *
 * 候选面板与输入框**同处宿主 shadow 树**：面板不被 Overlay 搬走，
 * `aria-activedescendant` 才能被读屏解析；选项是不可聚焦的 div，
 * 焦点始终留在 textarea 上（combobox 模式）。
 *
 * @attrs
 *  options {array} 候选项，元素为字符串或 {value, label}
 *  trigger {string | string[]} 触发前缀，默认 @；数组形式支持多个前缀
 *  split {string} 选中后追加在提及文本后的分隔符，默认空格
 *  value {string} 输入文本，model 属性
 *  placeholder {string} 占位文案
 *  loading {boolean} 候选加载中，默认 false
 *
 * @events
 *  select({value,label}) 选中候选时触发
 *  search({query,trigger}) 输入前缀后的关键字变化时触发，可据此异步更新 options
 *  update:value 文本变化
 *
 * @parts
 *  root 根节点、input 输入框、panel 候选面板、option 候选项
 *
 * @author holyhigh2
 */
@emits('select', 'search', 'update:value')
@tag('ce-mentions')
export class Mentions extends CompElem<null> {
  @prop({ type: Array, attribute: false }) options: Array<string | MentionOption> = [];
  @prop({ type: [String, Array] }) trigger: string | string[] = '@';
  @prop split = ' ';
  @prop({ type: String, model: true, attribute: false }) value = '';
  @prop placeholder = '';
  @prop loading = false;

  @state query = '';
  @state open = false;
  /** 面板的 fixed 定位（left/top/width/max-height），由 placePanel 计算 */
  @state popupStyle = '';

  @query('textarea') input: HTMLTextAreaElement;
  @query('.ce-picker-panel') panelEl: HTMLElement | null;

  /** 实例内的 id 前缀，供 aria-controls / aria-activedescendant 引用 */
  #uid = `ce-mentions-${++seq}`;
  /** 命中的前缀与它在文本中的起点，选中时据此替换 */
  #activePrefix = '@';
  #tokenStart = -1;
  /** IME 组词期间不解析前缀，否则拼音字母会被当成关键字 */
  #composing = false;

  /** 候选面板内核：索引、键盘、滚动都由它负责，模板只做渲染 */
  readonly panel = new PickerPanel({
    idPrefix: this.#uid,
    requestUpdate: () => this.forceUpdate(),
  });

  @csscope(Csscope.INNER)
  static get css() {
    return [style, panelStyle];
  }

  /////////////////////////////////// watches
  @watch('options', { immediate: true })
  watchOptions(): void {
    this.panel.setItems(this.filtered);
    this.forceUpdate();
  }

  //////////////////////////////////// methods
  private get prefixes(): string[] {
    const raw = this.trigger;
    const list = Array.isArray(raw) ? raw : String(raw ?? '').split(',');
    const normalized = list.map(item => String(item).trim()).filter(Boolean);
    return normalized.length ? normalized : ['@'];
  }

  private get candidates(): MentionOption[] {
    return (this.options ?? []).map(item =>
      typeof item === 'string' ? { value: item, label: item } : item
    );
  }

  private get filtered(): MentionOption[] {
    const keyword = this.query.trim().toLowerCase();
    if (!keyword) return this.candidates;
    return this.candidates.filter(item => item.label.toLowerCase().includes(keyword));
  }

  /**
   * 模板渲染用的行数据：把下标显式带在行对象上。
   * 不能依赖 forEach 项模板的第二参当下标——那里收到的是 keyFn 的返回值（候选 value），
   * 会让 optionId / 高亮比较拿到字符串，aria-activedescendant 与选项 id 对不上、高亮永不更新。
   */
  private get rows(): Array<{ item: MentionOption; index: number }> {
    return this.panel.items.map((item, index) => ({ item, index }));
  }

  /**
   * 在光标之前找最近的前缀，并确认前缀与光标之间没有空白。
   * 按光标而不是整段文本末尾判断，才能在任意位置（含行中）触发。
   */
  private detect(): { prefix: string; query: string; start: number } | null {
    const input = this.input;
    if (!input) return null;
    const text = input.value ?? '';
    const caret = input.selectionStart ?? text.length;
    const before = text.slice(0, caret);
    let start = -1;
    let prefix = '';
    for (const candidate of this.prefixes) {
      const at = before.lastIndexOf(candidate);
      if (at > start) {
        start = at;
        prefix = candidate;
      }
    }
    if (start < 0) return null;
    const tail = before.slice(start + prefix.length);
    if (/\s/.test(tail)) return null;
    return { prefix, query: tail, start };
  }

  private onInput(e: Event): void {
    const text = (e.target as HTMLTextAreaElement).value;
    this.updateProps({ value: text });
    this.emit('update:value', { value: text });
    if (this.#composing) return;
    this.#refresh();
  }

  private onCompositionStart(): void {
    this.#composing = true;
  }

  private onCompositionEnd(): void {
    this.#composing = false;
    this.#refresh();
  }

  /** 依据当前光标重新判定是否展示候选，关键字变化时通知外部拉取数据 */
  #refresh(): void {
    const hit = this.detect();
    if (!hit) {
      this.hidePanel();
      return;
    }
    const changed = hit.query !== this.query || hit.prefix !== this.#activePrefix;
    this.#activePrefix = hit.prefix;
    this.#tokenStart = hit.start;
    if (changed) {
      this.query = hit.query;
      this.panel.activeIndex = 0;
      this.panel.setItems(this.filtered);
      this.emit('search', { query: hit.query, trigger: hit.prefix });
    }
    this.showPanel();
    // 内核不是响应式的，候选与高亮变化后要让视图跟上
    this.forceUpdate();
  }

  private onKeydown(e: KeyboardEvent): void {
    if (!this.open) return;
    if (e.isComposing || (e as any).keyCode === 229) return;
    const handled = this.panel.handleKey(e, {
      onSelect: item => this.select(item),
      onClose: () => this.hidePanel(),
    });
    if (handled) this.forceUpdate();
  }

  private select(item: MentionOption): void {
    const text = this.input?.value ?? this.value ?? '';
    const caret = this.input?.selectionStart ?? text.length;
    const token = `${this.#activePrefix}${this.query}`;
    const at = this.#tokenStart >= 0 ? this.#tokenStart : text.slice(0, caret).lastIndexOf(token);
    const insert = `${this.#activePrefix}${item.label}${this.split}`;
    const replaced = at < 0
      ? `${text}${insert}`
      : `${text.slice(0, at)}${insert}${text.slice(caret)}`;
    this.updateProps({ value: replaced });
    this.emit('update:value', { value: replaced });
    this.emit('select', { value: item.value, label: item.label });
    this.hidePanel();
    // 光标落在插入文本之后；等一帧让模板写入 value 再定位
    setTimeout(() => {
      if (!this.input) return;
      this.input.value = replaced;
      const pos = (at < 0 ? text.length : at) + insert.length;
      this.input.focus();
      this.input.setSelectionRange(pos, pos);
    }, 0);
  }

  private showPanel(): void {
    if (this.open) return;
    // 先算好定位，面板首帧就落在正确位置，避免闪一下
    this.placePanel();
    this.open = true;
    document.addEventListener('pointerdown', this.#onDocPointerDown, true);
    window.addEventListener('scroll', this.#onViewportChange, true);
    window.addEventListener('resize', this.#onViewportChange);
  }

  private hidePanel(): void {
    if (!this.open) return;
    this.open = false;
    cancelAnimationFrame(this.#fitRaf);
    document.removeEventListener('pointerdown', this.#onDocPointerDown, true);
    window.removeEventListener('scroll', this.#onViewportChange, true);
    window.removeEventListener('resize', this.#onViewportChange);
  }

  /** 面板用 fixed 定位：滚动或窗口变化时锚点会动，需要跟着重算 */
  #onViewportChange = (): void => {
    if (this.open) this.placePanel();
  };

  #fitRaf = 0;
  /** 翻到上方时先按 max-height 估位，渲染后再按真实高度回贴一次 */
  #fitted = false;

  private placePanel(): void {
    const anchor = this.input;
    if (!anchor) return;
    const rect = computePopupRect(anchor.getBoundingClientRect(), {
      maxHeight: 256,
      minUsable: 120,
    });
    this.popupStyle = popupStyleText(rect);
    this.#fitted = rect.side === 'bottom';
    if (rect.side === 'bottom') return;
    cancelAnimationFrame(this.#fitRaf);
    this.#fitRaf = requestAnimationFrame(() => {
      const el = this.panelEl;
      if (!el || this.#fitted) return;
      const anchorRect = anchor.getBoundingClientRect();
      const height = Math.min(el.offsetHeight, rect.maxHeight);
      this.#fitted = true;
      this.popupStyle = popupStyleText({
        ...rect,
        top: anchorRect.top - 4 - height,
        maxHeight: height,
      });
    });
  }

  /** 点击面板之外关闭；composedPath 能穿过 shadow 边界 */
  #onDocPointerDown = (e: PointerEvent): void => {
    if (e.composedPath().includes(this)) return;
    this.hidePanel();
  };

  disconnectedCallback(): void {
    super.disconnectedCallback();
    cancelAnimationFrame(this.#fitRaf);
    document.removeEventListener('pointerdown', this.#onDocPointerDown, true);
    window.removeEventListener('scroll', this.#onViewportChange, true);
    window.removeEventListener('resize', this.#onViewportChange);
  }

  render(): Template {
    return h`
      <div class="ce-mentions" part="root">
        <textarea
          class="ce-mentions__input"
          part="input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="${this.open}"
          aria-controls="${this.panel.panelId}"
          aria-activedescendant="${this.open ? this.panel.activeId : ''}"
          value="${this.value}"
          placeholder="${this.placeholder || t('mentions.placeholder')}"
          @input="${this.onInput}"
          @keydown="${this.onKeydown}"
          @compositionstart="${this.onCompositionStart}"
          @compositionend="${this.onCompositionEnd}"
        ></textarea>
        ${ifTrue(this.open, () => h`
          <div class="ce-picker-panel" part="panel" id="${this.panel.panelId}" role="listbox" aria-multiselectable="false" style="${this.popupStyle}">
            ${ifTrue(!!this.loading, () => h`<div class="ce-picker-panel__hint">${t('mentions.loading')}</div>`)}
            ${ifTrue(!this.loading && this.panel.count < 1, () => h`<div class="ce-picker-panel__hint">${t('mentions.empty')}</div>`)}
            ${ifTrue(!this.loading && this.panel.count > 0, () => h`
              <div class="ce-picker-panel__viewport">
                <div class="ce-picker-panel__spacer">
                  ${forEach(this.rows, (row) => `${row.index}:${row.item.value}`, (row) => h`
                    <div
                      class="ce-picker-option"
                      part="option"
                      id="${this.panel.optionId(row.index)}"
                      role="option"
                      aria-selected="false"
                      aria-disabled="${row.item.disabled ? 'true' : 'false'}"
                      ${classes({ 'is-active': row.index === this.panel.activeIndex, 'is-disabled': !!row.item.disabled })}
                      @mouseenter="${() => {
                        if (row.item.disabled) return;
                        this.panel.activeIndex = row.index;
                        this.forceUpdate();
                      }}"
                      @mousedown.prevent
                      @click="${() => {
                        if (row.item.disabled) return;
                        this.select(row.item);
                      }}"
                    >${row.item.label}</div>
                  `)}
                </div>
              </div>
            `)}
          </div>
        `)}
      </div>
    `;
  }
}
