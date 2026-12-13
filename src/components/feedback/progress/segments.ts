/**
 * 分段进度条的公共归一化逻辑。
 *
 * 线性条与环形环共用同一份「段 → 百分比区间」的换算：组件只负责把 [start, end]
 * 翻译成各自的几何（宽度 / 弧长），归一化、超量压缩、颜色解析都收敛在这里，
 * 避免两套实现各写一遍后漂移。
 */
import { getRGBColorValue } from "../../../utils/color";

/** 分段进度条的单个段 */
export interface ProgressSegment {
  /** 段数值，任意量纲；非数字、0 与负值会被忽略 */
  value: number;
  /** 段颜色：语义色 info/success/warning/error/text 或任意 CSS 颜色；缺省继承 currentColor */
  color?: string;
  /** 段名称，供图例、提示与读屏使用 */
  label?: string;
}

/** 归一化后的段：位置一律换算成 0-100 的百分比区间 */
export interface ProgressSegmentSlice {
  /** 原始序号，用于稳定 diff */
  index: number;
  /** 原始数值 */
  value: number;
  /** 起始位置，0-100 */
  start: number;
  /** 结束位置，0-100 */
  end: number;
  /** 段自身占比，0-100 */
  percent: number;
  /** 已解析的颜色（语义色为 CSS 变量） */
  color: string;
  label: string;
}

const SEMANTIC_COLORS = new Set(["info", "success", "warning", "error", "text"]);

/** 百分比保留 4 位小数：避免 46/80*100 这类算式把 57.49999999999999% 写进 DOM */
const pct = (n: number) => Math.round(n * 1e4) / 1e4;

/**
 * 解析段颜色：语义色走 CSS 变量以跟随主题，其余按 CSS 颜色处理。
 * 直接写死十六进制会失去暗色主题与主题切换能力，所以语义色不在这里求值。
 */
export function resolveSegmentColor(color?: string): string {
  if (!color) return "currentColor";
  if (SEMANTIC_COLORS.has(color)) return `var(--ce-color-${color})`;
  if (color.startsWith("var(")) return color;
  const rgb = getRGBColorValue(color);
  return rgb ? `rgb(${rgb})` : color;
}

/**
 * 归一化分段数据。
 *
 * @param segments 段列表
 * @param total 总量（分母）。缺省或非正数时取各段之和，各段合计正好铺满 100%
 * @returns 按顺序排列的百分比区间；无有效段时返回空数组
 */
export function normalizeSegments(
  segments: ProgressSegment[] | undefined,
  total?: number
): ProgressSegmentSlice[] {
  if (!Array.isArray(segments) || segments.length === 0) return [];

  const items = segments
    .map((segment, index) => ({
      index,
      value: Number(segment?.value),
      color: segment?.color,
      label: segment?.label ?? "",
    }))
    .filter((item) => Number.isFinite(item.value) && item.value > 0);
  if (items.length === 0) return [];

  const sum = items.reduce((acc, item) => acc + item.value, 0);
  // total 缺省时以合计为分母；显式给出时以它为分母，余量留空轨道
  const denominator = Number.isFinite(total) && (total as number) > 0 ? (total as number) : sum;
  // 合计超出总量时整体压缩：直接截断会让排在后面的段整段消失，压缩至少保留占比关系
  const compressed = sum > denominator;

  let cursor = 0;
  return items.map((item) => {
    const percent = pct(compressed ? (item.value / sum) * 100 : (item.value / denominator) * 100);
    const start = cursor;
    const end = Math.min(100, pct(start + percent));
    cursor = end;
    return {
      index: item.index,
      value: item.value,
      start,
      end,
      percent: pct(end - start),
      color: resolveSegmentColor(item.color),
      label: item.label,
    };
  });
}

/** 段占比摘要，用于 aria-label：让读屏一次读完构成，而不是逐段报数 */
export function describeSegments(slices: ProgressSegmentSlice[]): string {
  return slices
    .map((slice) => {
      const percent = Math.round(slice.percent * 10) / 10;
      return slice.label ? `${slice.label} ${percent}%` : `${percent}%`;
    })
    .join(", ");
}

/**
 * 线性条的分段圆角：与环形一致，每段都是独立胶囊，四角全圆。
 * 段间缝隙由 padding + content-box 裁切让出，相邻圆角不会被彼此吞掉，
 * 因此不需要像首尾相连的实心条那样只给首段左侧、末段右侧上圆角。
 * rounded=false 时回到直角，便于做更密集的分布条。
 */
export function segmentRadius(rounded: boolean): string {
  return rounded ? "var(--ce-round-pill)" : "";
}
