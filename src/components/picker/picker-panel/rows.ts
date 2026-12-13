import type { PickerOption, PickerRow } from "./PickerPanel";

/** `{ 组名: [选项] }` 形式的分组数据，与 `ce-list-picker` / `ce-select` 的 data 约定一致 */
export interface PickerGroupData {
  [groupLabel: string]: Array<Record<string, any>>;
}

export type PickerSourceData = Array<Record<string, any>> | PickerGroupData;

export interface PickerFieldNames {
  label?: string;
  value?: string;
  disabled?: string;
}

const labelOf = (item: Record<string, any>, names: PickerFieldNames): string =>
  String(item?.[names.label ?? "label"] ?? item?.[names.value ?? "value"] ?? "");

const isGrouped = (data: PickerSourceData): data is PickerGroupData =>
  !!data && typeof data === "object" && !Array.isArray(data);

/**
 * 把 `data` 归一成面板行：数组是扁平选项，对象是「组名 → 选项」的分组。
 * 组头不参与索引，只负责视觉分组与 `role=group`。
 */
export function toPickerRows(data: PickerSourceData, names: PickerFieldNames = {}): PickerRow[] {
  const rows: PickerRow[] = [];
  const pushOptions = (list: Array<Record<string, any>> | undefined) => {
    (list ?? []).forEach((item, i) => {
      const option: PickerOption = {
        value: item?.[names.value ?? "value"],
        label: labelOf(item, names),
        disabled: !!item?.[names.disabled ?? "disabled"],
        raw: item,
      };
      rows.push({ type: "option", option, key: `o-${rows.length}-${i}` });
    });
  };

  if (isGrouped(data)) {
    Object.keys(data).forEach((group) => {
      if (!data[group]?.length) return;
      rows.push({ type: "group", label: group, key: `g-${group}` });
      pushOptions(data[group]);
    });
    return rows;
  }
  pushOptions(data);
  return rows;
}

/**
 * 按关键字过滤行：选项按 label 包含匹配（忽略大小写），
 * 组内全部被过滤掉时组头一并消失，不留空分组。
 */
export function filterPickerRows(rows: PickerRow[], keyword: string): PickerRow[] {
  const q = (keyword ?? "").trim().toLowerCase();
  if (!q) return rows;
  const out: PickerRow[] = [];
  let pending: PickerRow | null = null;
  let pendingCount = 0;
  for (const row of rows) {
    if (row.type === "group") {
      pending = row;
      pendingCount = 0;
      continue;
    }
    if (!row.option.label.toLowerCase().includes(q)) continue;
    if (pending && pendingCount === 0) out.push(pending);
    if (pending) pendingCount++;
    out.push(row);
  }
  return out;
}
