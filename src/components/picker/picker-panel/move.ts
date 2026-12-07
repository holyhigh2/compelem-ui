/**
 * 在候选序列里移动索引：循环、跳过禁用项，没有可用项时返回 -1。
 *
 * 单列面板（PickerPanel）与多列级联（Cascader 的列内移动）共用同一套语义，
 * 避免各自实现时对「全禁用」「跨边界」的处理出现分歧。
 */
export function moveIndex<T extends { disabled?: boolean }>(
  items: readonly T[],
  from: number,
  delta: number
): number {
  const total = items.length;
  if (!total || !delta) return total ? Math.max(0, Math.min(from, total - 1)) : -1;
  const step = delta > 0 ? 1 : -1;
  let remaining = Math.abs(delta);
  // from 允许为 -1（表示「起点之前」），循环取模后自然落到 0 或末项
  let index = from;
  let moved = false;
  // 最多绕两圈，防止「只剩禁用项」时死循环
  let guard = total * 2;
  while (remaining > 0 && guard-- > 0) {
    index = (index + step + total) % total;
    if (!items[index].disabled) {
      remaining--;
      moved = true;
    }
  }
  return moved ? index : -1;
}
