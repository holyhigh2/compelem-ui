/**
 * 内联浮层的视口定位计算。
 *
 * 面板仍留在宿主 shadow 树里（ARIA 同树），但用 `position: fixed` 定位：
 * `absolute` 会被任何 `overflow: hidden` 的祖先（卡片、表格滚动区、文档示例块）裁掉，
 * 而 `fixed` 只受 `transform` / `filter` / `contain` 祖先影响，覆盖面大得多。
 */
export interface PopupAnchorLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface PopupOptions {
  /** 与触发控件的间距，默认 4 */
  offset?: number;
  /** 与视口边缘的最小留白，默认 8 */
  edge?: number;
  /** 面板最大高度，默认 256 */
  maxHeight?: number;
  /** 空间不足时翻到上方所需的可用高度下限，默认 96 */
  minUsable?: number;
  /** 与触发控件同宽，默认 true */
  matchWidth?: boolean;
  /** 最小宽度，默认 0 */
  minWidth?: number;
  /** 显式宽度（px），优先于 matchWidth 推导；用于 clamp 之后的实际宽度 */
  width?: number;
}

export interface PopupRect {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  side: 'top' | 'bottom';
}

/**
 * 计算面板的 fixed 定位矩形。纯函数，便于单测。
 * 上下空间都比较窄时选更宽的一侧，并把 maxHeight 收到可用空间内。
 */
export function computePopupRect(anchor: PopupAnchorLike, options: PopupOptions = {}): PopupRect {
  const offset = options.offset ?? 4;
  const edge = options.edge ?? 8;
  const cap = options.maxHeight ?? 256;
  const minUsable = options.minUsable ?? 96;
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;

  const below = vh - anchor.bottom - offset - edge;
  const above = anchor.top - offset - edge;
  const side: 'top' | 'bottom' = below < Math.min(cap, minUsable) && above > below ? 'top' : 'bottom';
  const available = side === 'bottom' ? below : above;
  const maxHeight = Math.max(64, Math.min(cap, available));

  const width = Math.max(
    options.minWidth ?? 0,
    options.width ?? (options.matchWidth === false ? Math.min(anchor.width, vw - edge * 2) : anchor.width)
  );
  const left = Math.max(edge, Math.min(anchor.left, vw - width - edge));
  const top = side === 'bottom' ? anchor.bottom + offset : anchor.top - offset - maxHeight;

  return { left, top, width, maxHeight, side };
}

/** 把矩形落成 inline style 字符串，宿主直接塞进模板 */
export function popupStyleText(rect: PopupRect): string {
  return [
    'position:fixed',
    `left:${Math.round(rect.left)}px`,
    `top:${Math.round(rect.top)}px`,
    `width:${Math.round(rect.width)}px`,
    `max-height:${Math.round(rect.maxHeight)}px`,
  ].join(';');
}
