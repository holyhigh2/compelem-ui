/**
 * 候选项。value 只在宿主侧有意义（select 的值 / mentions 的插入值），
 * 面板内核只负责展示、索引与选中回传。
 */
import { moveIndex } from './move';

export interface PickerOption {
  value: any;
  label: string;
  disabled?: boolean;
  /** 归一化前的原始数据项，保留 avatar 等业务字段；由 toPickerRows 填充 */
  raw?: Record<string, any>;
}

/**
 * 面板的一行。组头（`group`）不可聚焦、不参与索引，只占一行高度并包一层 `role=group`。
 * 下标 `index` 由内核重建，宿主传入时会被覆盖。
 */
export type PickerRow =
  | { type: "group"; label: string; key: string; index?: number }
  | { type: "option"; option: PickerOption; key: string; index?: number };

/** 虚拟化参数：开启后只渲染可视窗口内的行 */
export interface PickerPanelVirtual {
  rowHeight: number;
  /** 组头行高，省略时与 rowHeight 相同 */
  groupRowHeight?: number;
  viewportHeight: number;
  overscan?: number;
}

export interface PickerPanelInit {
  /** option id 前缀，最终形如 `${idPrefix}-opt-3`，供 aria-activedescendant 引用 */
  idPrefix: string;
  /** 索引/滚动变化后通知宿主重渲染（内核本身不带响应式） */
  requestUpdate?: () => void;
  virtual?: PickerPanelVirtual;
}

export interface PickerKeyHandlers {
  /** Enter：确认当前高亮项 */
  onSelect?: (item: PickerOption, index: number) => void;
  /** Esc / Tab：关闭面板 */
  onClose?: (reason: "escape" | "tab") => void;
}

/**
 * 候选面板内核：行模型、索引、键盘、虚拟化窗口。
 *
 * 只被 select / cascader / mentions 组合使用，**不是自定义元素**：
 * 面板必须与触发控件落在同一棵 shadow 树里，`aria-activedescendant`
 * 才能被读屏解析；做成独立标签会多一层 shadow 边界。
 *
 * 模板由各宿主内联书写（compelem 的 h 模板不接受运行时返回的 Template 插值），
 * 但结构、类名与 ARIA 约定统一由这里定义，见 docs/picker-panel.md。
 *
 * 内核不持有响应式状态，改动后由宿主自行 forceUpdate()。
 */
export class PickerPanel {
  /** 渲染行：可能含组头 */
  rows: PickerRow[] = [];
  /** 可选项序列（由 rows 派生），键盘与高亮只在它上面走 */
  items: PickerOption[] = [];
  /** 当前渲染窗口内的行（虚拟化时为切片，否则等于 rows） */
  window: PickerRow[] = [];
  /** 窗口上方的留白高度，配合 `totalHeight` 撑出滚动条 */
  padTop = 0;
  activeIndex = 0;
  scrollTop = 0;
  readonly idPrefix: string;
  /** 虚拟化参数可在运行期调整（宿主换行高 / 面板高度时），改动后窗口会重算 */
  virtual?: PickerPanelVirtual;
  private readonly requestUpdate?: () => void;
  /** option 序号 → 行号 */
  private optionRow: number[] = [];
  /** 每行的 top 偏移 */
  private rowOffsets: number[] = [];
  private totalHeight = 0;

  constructor(init: PickerPanelInit) {
    this.idPrefix = init.idPrefix;
    this.requestUpdate = init.requestUpdate;
    this.virtual = init.virtual;
  }

  get count(): number {
    return this.items.length;
  }

  get active(): PickerOption | undefined {
    return this.items[this.activeIndex];
  }

  get activeId(): string {
    return this.active ? this.optionId(this.activeIndex) : "";
  }

  get panelId(): string {
    return `${this.idPrefix}-panel`;
  }

  /** 内容总高（虚拟化时用于撑开滚动区） */
  get contentHeight(): number {
    return this.totalHeight;
  }

  /** 当前高亮行在 rows 中的位置，非虚拟化或空列表返回 -1 */
  get activeRow(): number {
    return this.optionRow[this.activeIndex] ?? -1;
  }

  optionId(index: number): string {
    return `${this.idPrefix}-opt-${index}`;
  }

  groupId(key: string): string {
    return `${this.idPrefix}-group-${key}`;
  }

  /**
   * 设置带分组的行数据。option 行的 index 由内核重建，
   * 宿主可只提供 `{ type, label | option }`。
   */
  setRows(rows: PickerRow[]): void {
    this.rows = (rows ?? []).map((row, i) => ({ ...row, key: row.key || `${row.type}-${i}` })) as PickerRow[];
    this.#rebuild();
    this.#syncActive();
  }

  /** 扁平候选（单 section 语法糖），Mentions 等无分组场景用 */
  setItems(items: PickerOption[]): void {
    this.setRows((items ?? []).map((option, i) => ({ type: "option" as const, option, key: `o-${i}` })));
  }

  /** 调整虚拟化参数（行高、视口高度），会重建行偏移与窗口 */
  setVirtual(virtual?: PickerPanelVirtual): void {
    this.virtual = virtual;
    this.#rebuild();
  }

  /** 循环移动 |delta| 步，跳过禁用项；列表里没有可用项时原地不动 */
  move(delta: number): boolean {
    if (!this.items.length || !delta) return false;
    const index = moveIndex(this.items, this.activeIndex, delta);
    if (index < 0) return false;
    this.activeIndex = index;
    this.ensureVisible();
    return true;
  }

  first(): boolean {
    for (let i = 0; i < this.items.length; i++) {
      if (!this.items[i].disabled) {
        this.activeIndex = i;
        this.ensureVisible();
        return true;
      }
    }
    return false;
  }

  last(): boolean {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (!this.items[i].disabled) {
        this.activeIndex = i;
        this.ensureVisible();
        return true;
      }
    }
    return false;
  }

  /** 翻页：虚拟化时按可视行数，否则按 6 行估算 */
  page(step: number): boolean {
    const rows = this.virtual
      ? Math.max(1, Math.floor(this.virtual.viewportHeight / this.virtual.rowHeight))
      : 6;
    return this.move(step * rows);
  }

  /** 当前需要渲染的行区间 [start, end) */
  get range(): [number, number] {
    if (!this.virtual) return [0, this.rows.length];
    const { viewportHeight, overscan = 2 } = this.virtual;
    const start = Math.max(0, this.#rowAt(this.scrollTop) - overscan);
    // 视口底边正好落在行边界时，那一行并不完整可见，用「严格小于」避免多渲染一行
    const end = Math.min(
      this.rows.length,
      this.#rowBefore(this.scrollTop + viewportHeight) + 1 + overscan
    );
    return [start, Math.max(start, end)];
  }

  onScroll(top: number): void {
    this.scrollTop = top;
    this.#updateWindow();
    this.requestUpdate?.();
  }

  /** 把内核维护的 scrollTop 写回滚动容器（键盘移动后调用） */
  syncScroll(el?: HTMLElement | null): void {
    if (!el || !this.virtual) return;
    if (Math.abs(el.scrollTop - this.scrollTop) > 1) el.scrollTop = this.scrollTop;
  }

  /**
   * 统一键盘矩阵。返回 true 表示该按键已被面板消费（调用方据此决定是否再处理）。
   * 输入法组合期由调用方拦截，这里不重复判断。
   */
  handleKey(e: KeyboardEvent, handlers: PickerKeyHandlers = {}): boolean {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        this.move(1);
        return true;
      case "ArrowUp":
        e.preventDefault();
        this.move(-1);
        return true;
      case "Home":
        e.preventDefault();
        this.first();
        return true;
      case "End":
        e.preventDefault();
        this.last();
        return true;
      case "PageDown":
        e.preventDefault();
        this.page(1);
        return true;
      case "PageUp":
        e.preventDefault();
        this.page(-1);
        return true;
      case "Enter": {
        const item = this.active;
        if (!item || item.disabled) return false;
        e.preventDefault();
        handlers.onSelect?.(item, this.activeIndex);
        return true;
      }
      case "Escape":
        e.preventDefault();
        // 面板自己关闭，不让外层浮层再收到 ESC 触发一层抖动
        e.stopPropagation();
        handlers.onClose?.("escape");
        return true;
      case "Tab":
        handlers.onClose?.("tab");
        return false;
      default:
        return false;
    }
  }

  #rebuild(): void {
    const items: PickerOption[] = [];
    const optionRow: number[] = [];
    const offsets: number[] = [];
    let y = 0;
    this.rows.forEach((row, i) => {
      offsets.push(y);
      if (row.type === "option") {
        row.index = items.length;
        optionRow[items.length] = i;
        items.push(row.option);
      }
      y += this.#height(row);
    });
    this.items = items;
    this.optionRow = optionRow;
    this.rowOffsets = offsets;
    this.totalHeight = y;
    this.#updateWindow();
  }

  #syncActive(): void {
    if (!this.items.length) {
      this.activeIndex = 0;
      return;
    }
    if (this.activeIndex > this.items.length - 1) this.activeIndex = this.items.length - 1;
    if (this.activeIndex < 0) this.activeIndex = 0;
    if (this.items[this.activeIndex]?.disabled) this.move(1);
  }

  #height(row: PickerRow): number {
    if (!this.virtual) return 0;
    return row.type === "group"
      ? this.virtual.groupRowHeight ?? this.virtual.rowHeight
      : this.virtual.rowHeight;
  }

  #updateWindow(): void {
    const [start, end] = this.range;
    this.window = this.rows.slice(start, end);
    this.padTop = this.rowOffsets[start] ?? 0;
  }

  /** 给定滚动位置找行号：二分，行数可能上千 */
  #rowAt(y: number): number {
    return this.#search(y, false);
  }

  /** 找 top 严格小于 y 的最后一行；y 落在行边界时返回上一行 */
  #rowBefore(y: number): number {
    return this.#search(y, true);
  }

  #search(y: number, strict: boolean): number {
    const offsets = this.rowOffsets;
    if (!offsets.length) return strict ? -1 : 0;
    let lo = 0;
    let hi = offsets.length - 1;
    if (offsets[0] > y || (strict && offsets[0] >= y)) return strict ? -1 : 0;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (strict ? offsets[mid] < y : offsets[mid] <= y) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** 高亮项滚入视口：只改 scrollTop，DOM 由 syncScroll 落盘 */
  private ensureVisible(): void {
    if (!this.virtual) return;
    const rowIndex = this.activeRow;
    if (rowIndex < 0) return;
    const top = this.rowOffsets[rowIndex];
    const height = this.#height(this.rows[rowIndex]);
    const { viewportHeight } = this.virtual;
    if (top < this.scrollTop) this.scrollTop = top;
    else if (top + height > this.scrollTop + viewportHeight) {
      this.scrollTop = top + height - viewportHeight;
    }
    this.#updateWindow();
    this.requestUpdate?.();
  }
}
