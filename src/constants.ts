import * as fx from 'myfx'
import { compareDate, filter, includes, isArray, isBlank, isDefined, isEmpty, isNil, keys, max, mean, median, min, size, some, sum, test, toFixed } from "myfx"
export const RandomColors = [
    '#F44336',//red
    '#E91E63',//pink
    '#9C27B0',//purple
    '#2196F3',//blue
    '#009688',//teal
    '#4CAF50',//green
    '#8BC34A',//light-green
    '#FF9800',//orange
    '#795548',//brown
    '#607D8B',//blue-grey
    '#757575',//grey
    '#CDDC39',//lime
    '#3F51B5',//indigo
    '#FFC107',//amber
]
export enum DataType {
    Text = 'text',
    Number = 'number',
    Time = 'time',
    Date = 'date',
    DateTime = 'datetime',
    Tag = 'tag',
    User = 'user',
    Image = 'image'
}

export enum AlignType {
    Justify = 'justify',
    Left = 'left',
    Center = 'center',
    Right = 'right'
}
export enum SortType {
    Asc = 'asc',
    Desc = 'desc'
}
export enum FilterType {
    Time = 'time',
    DateTime = 'datetime',
    Number = 'number',
    Text = 'text',
    Tag = 'tag',
    User = 'user',
    Value = 'value'
}

export enum Direction {
    Left = 'left',
    Right = 'right',
    Top = 'top',
    Bottom = 'bottom'
}
export enum Side {
    Start = 'start',
    End = 'end'
}
export enum TipPlacement {
    Start = 'start',
    End = 'end',
    InsideStart = 'insidestart',
    InsideEnd = 'insideend',
    Center = 'center'
}
/**
 * 数值列统计口径：空值（null/undefined/空串）与非数字文本在统计阶段会被
 * `parseFloat` 转成 NaN，直接交给 myfx 会让 sum/mean 等整列变成 NaN。
 * 数值指标统一只统计有限数字：空值不按 0 计（0 是有效值），整列无有效值时返回 undefined。
 */
const numericMetric = (calc: (nums: number[]) => number) => (nums: number[]) => {
    let valid = filter(nums, n => Number.isFinite(n))
    return valid.length > 0 ? calc(valid) : undefined
}
const MetricsNumber = {
    max: { k: '最大', v: numericMetric(max) },
    min: { k: '最小', v: numericMetric(min) },
    median: { k: '中间', v: numericMetric(median) },
    mean: { k: '平均', v: numericMetric(mean) },
    sum: { k: '求和', v: numericMetric(sum) },
    range: { k: '极差', v: numericMetric(nums => fx.max(nums) - fx.min(nums)) }
}
const MetricsDate = {
    min: {
        k: '最早', v: (dates: string[]) => {
            let dateMap = new Map<number, string>();
            dates.forEach(date => {
                if (!date) return;
                let d = fx.toDate(date).getTime();
                dateMap.set(d, date);
            });
            return dateMap.get(fx.min(fx.keys(dateMap)))
        }
    },
    max: {
        k: '最晚', v: (dates: string[]) => {
            let dateMap = new Map<number, string>();
            dates.forEach(date => {
                if (!date) return;
                let d = fx.toDate(date).getTime();
                dateMap.set(d, date);
            });
            return dateMap.get(fx.max(fx.keys(dateMap)))
        }
    },
    range: {
        k: '极差（天）', v: (dates: string[]) => {
            let dateMap = new Map<number, string>();
            dates.forEach(date => {
                if (!date) return;
                let d = fx.toDate(date).getTime();
                dateMap.set(d, date);
            });
            let maxDate = dateMap.get(fx.max(fx.keys(dateMap)))!;
            let minDate = dateMap.get(fx.min(fx.keys(dateMap)))!;
            return fx.compareDate(maxDate, minDate);
        }
    }
}
const MetricsTime = {
    min: {
        k: '最早', v: (times: string[]) => {
            let timeMap = new Map<number, string>();
            times.forEach(time => {
                if (!time) return;
                // 处理时间字符串，转换为时间戳
                // 假设时间格式为 "HH:mm:ss"
                let parts = time.split(':');
                if (parts.length < 2) return; // 确保时间格式正确
                let d = parseInt(parts[0]) * 60 + parseInt(parts[1]);
                timeMap.set(d, time);
            });
            return timeMap.get(min(keys(timeMap)))
        }
    },
    max: {
        k: '最晚', v: (times: string[]) => {
            let timeMap = new Map<number, string>();
            times.forEach(time => {
                if (!time) return;
                // 处理时间字符串，转换为时间戳
                // 假设时间格式为 "HH:mm:ss"
                let parts = time.split(':');
                if (parts.length < 2) return; // 确保时间格式正确
                let d = parseInt(parts[0]) * 60 + parseInt(parts[1]);
                timeMap.set(d, time);
            });
            return timeMap.get(max(keys(timeMap)))
        }
    },
    range: {
        k: '极差（分钟）', v: (times: string[]) => {
            let timeMap = new Map<number, string>();
            times.forEach(time => {
                if (!time) return;
                // 处理时间字符串，转换为时间戳
                // 假设时间格式为 "HH:mm:ss"
                let parts = time.split(':');
                if (parts.length < 2) return; // 确保时间格式正确
                let d = parseInt(parts[0]) * 60 + parseInt(parts[1]);
                timeMap.set(d, time);
            });
            let maxTime = timeMap.get(max(keys(timeMap)))!;
            let minTime = timeMap.get(min(keys(timeMap)))!;
            return compareDate(maxTime, minTime, 'm');
        }
    }
}
/**
 * 列统计口径：v 是取值函数。入参是该列的原始值数组 —— 元素类型随列的
 * DataType 而变（number[] / string[] / 日期串…），各 Metrics* 常量在自己的
 * 形参上写窄类型。这里必须是 `any[]` 而不是 `unknown[]`：strictFunctionTypes
 * 下形参逆变，`(dates: string[]) => …` 不能赋给 `(values: unknown[]) => …`。
 * 返回值同样保持 `any`：消费侧（TableExtensionStats）把它当 string|number 用，
 * 收口成 `string | number | undefined` 需要一并处理 `undefined` 落进
 * `statsColValueMap` 的路径，属独立一轮改动。
 */
export type StatCalculator = (values: any[]) => any
export type StatMetric = { k: string, v: StatCalculator }
export const STATS_METRICS: Record<string, Record<string, StatMetric>> = {
    [DataType.Number]: MetricsNumber,
    [DataType.Date]: MetricsDate,
    [DataType.DateTime]: MetricsDate,
    [DataType.Time]: MetricsTime
}
export const STATS_METRICS_BASE = {
    filled: { k: '已填写', v: (nums: any[]) => filter(nums, n => !isBlank(n) && !isNil(n) && !fx.isNaN(n)).length },
    notfilled: { k: '未填写', v: (nums: any[]) => filter(nums, n => isBlank(n) || isNil(n) || fx.isNaN(n)).length },
    filledpercent: {
        k: '已填写占比', v: (nums: any[]) => {
            let filledNum = filter(nums, n => !isBlank(n) && !isNil(n) && !fx.isNaN(n)).length
            return toFixed(filledNum / size(nums) * 100) + '%'
        }
    },
    notfilledpercent: {
        k: '未填写占比', v: (nums: any[]) => {
            let notFilledNum = filter(nums, n => isBlank(n) || isNil(n) || fx.isNaN(n)).length
            return toFixed(notFilledNum / size(nums) * 100) + '%'
        }
    },
    none: { k: '不显示', v: () => { } }
}
export const EMPTY_TAG_LABEL_COLOR = "#a3a3a3"
export const EMPTY_TAG_LABEL = '[空]'
/**
 * 行过滤器：判定某一行的某一列在给定的过滤条件下是否命中。
 * condition 的形状随 FilterType 而变（文本 / 区间对象 / 标签数组…），
 * 三个参数都是必填的：`notfilled` / `filled` 只看前两参，靠「形参可少」吸收。
 */
export type RowFilterFn = (row: Record<string, any>, prop: string, condition: string | Record<string, any> | string[]) => boolean
/**
 * 显示格式化器：把一条数据（树节点、列表项）映射成展示文本。
 * 列表选择器与树共用这一契约（`setFormatter`），条目形状由使用者决定。
 */
export type FormatterFn = (item: Record<string, any>) => string
export const FilterFunctionMap: Record<string, RowFilterFn> = {
    notfilled: (row: Record<string, any>, prop: string) => {
        let data = row[prop]
        return isBlank(data) || isNil(data) || fx.isNaN(data)
    },
    filled: (row: Record<string, any>, prop: string) => {
        let data = row[prop]
        return !isBlank(data) && !isNil(data) && !fx.isNaN(data)
    },
    tag: (row: Record<string, any>, prop: string, tags: string | Record<string, any> | string[]) => !tags ? true : some(tags, v => {
        if (isBlank(v) || isNil(v) || v === EMPTY_TAG_LABEL) {
            if (isBlank(row[prop])) return true
            if (isNil(row[prop])) return true
        }
        if (isArray(row[prop])) return includes(row[prop], v)
        return row[prop] === v
    }),
    user: (row: Record<string, any>, prop: string, users: string | Record<string, any> | string[]) => !users ? true : some(users, v => {
        if (isBlank(v) || isNil(v) || v === EMPTY_TAG_LABEL) {
            if (isBlank(row[prop])) return true
            if (isNil(row[prop])) return true
        }
        if (isArray(row[prop])) return includes(row[prop], v)
        return row[prop] === v
    }),
    // 文本：单值为包含匹配；数组为多值 OR（任一子串命中即保留）
    text: (row: Record<string, any>, prop: string, value: string | Record<string, any> | string[]) => {
        if (isArray(value)) {
            if (isEmpty(value)) return true
            return some(value, v => !isBlank(v) && test(row[prop], v + '', 'i'))
        }
        return test(row[prop], value + '', 'i')
    },
    value: (row: Record<string, any>, prop: string, target: string | Record<string, any> | string[] | null) => {
        const data = row[prop]
        if (isArray(target)) return some(target, v => data === v || (isArray(data) && includes(data, v)))
        if (data === target) return true
        if (data == null && target == null) return true
        if (isArray(data) && target != null) return includes(data, target)
        return false
    },
    number: (row: Record<string, any>, prop: string, value: string | Record<string, any> | string[]) => {
        let v = parseFloat(row[prop]) || 0
        let rs = true
        let { min, max } = value as Record<string, any>
        if (isDefined(min) && !isBlank(min)) {
            if (v < min) {
                rs = false;
            }
        }
        if (isDefined(max) && !isBlank(max)) {
            if (v > max) { rs = false; }
        }
        return rs
    },
    time: (row: Record<string, any>, prop: string, value: string | Record<string, any> | string[]) => {
        let v = row[prop]
        let hm = v.split(':')
        let rs = true
        let { min, max } = value as Record<string, any>
        if (isDefined(min)) {
            let minHm = min.split(':')
            if (hm[0] < minHm[0] || hm[1] < minHm[1]) rs = false
        }
        if (isDefined(max)) {
            let maxHm = max.split(':')
            if (hm[0] > maxHm[0] || hm[1] > maxHm[1]) rs = false
        }
        return rs
    },
    datetime: (row: Record<string, any>, prop: string, value: string | Record<string, any> | string[]) => {
        let v = row[prop]
        let rs = true
        let { min, max, type } = value as Record<string, any>
        if (isDefined(min) && !isEmpty(min)) {
            rs = compareDate(v, min, type) >= 0;
        }
        if (rs && isDefined(max) && !isEmpty(max)) {
            rs = compareDate(v, max, type) <= 0;
        }
        return rs
    }
}

export enum KeyboardKey {
    Backspace = ' ',
    Esc = 'Escape'
}

/** 尺寸档位：全部尺寸型组件共用（xs→xl），组件默认值一律 MD */
export enum AppearanceSize {
    XS = 'xs',
    SM = 'sm',
    MD = 'md',
    LG = 'lg',
    XL = 'xl'
}

/**
 * 垂直密度档位（`density` 属性）：控制行高、项间距与纵向留白，
 * 与 `size`（字号/图标/控件高度比例）正交。
 */
export enum AppearanceDensity {
    //紧凑
    Compact = 'compact',
    //舒适（默认）
    Default = 'default',
    //宽松
    Loose = 'loose'
}

/** 语义色：color 与（历史）type 属性共用的命名色，与 --ce-color-* 令牌一一对应 */
export enum SemanticColor {
    Primary = 'primary',
    Info = 'info',
    Success = 'success',
    Warning = 'warning',
    Error = 'error',
    Text = 'text'
}

/**
 * 通用事件名词汇表。
 * Change = 用户提交/确认后的值变化；Input = 输入过程中的实时值；
 * Update 前缀（update:<prop>）= model prop 的双向同步，不应用于用户动作语义；
 * Close = 弹层关闭（含用户取消）；Confirm / Cancel = 需要显式二选一操作的确认层。
 */
export enum ComponentEvent {
    Change = 'change',
    Input = 'input',
    Focus = 'focus',
    Blur = 'blur',
    Clear = 'clear',
    Close = 'close',
    Confirm = 'confirm',
    Cancel = 'cancel',
    UpdatePrefix = 'update:',
    UpdateValue = 'update:value'
}

/** 通用 slot 名词汇表；方向型内容优先 Prepend/Append（见规范文档） */
export enum ComponentSlot {
    Default = 'default',
    Prepend = 'prepend',
    Append = 'append',
    Header = 'header',
    Footer = 'footer',
    Label = 'label',
    Icon = 'icon'
}

export const Operators = [
    { label: '=', tooltip: '等于', value: '=', applies: [DataType.Tag, DataType.Text, DataType.User, DataType.Date, DataType.DateTime, DataType.Time, DataType.Number] },//文本
    { label: '≠', tooltip: '不等于', value: '≠', applies: [DataType.Tag, DataType.Text, DataType.User, DataType.Date, DataType.DateTime, DataType.Time, DataType.Number] },//文本
    { label: '>', tooltip: '大于', value: '>', applies: [DataType.Date, DataType.DateTime, DataType.Time, DataType.Number] as string[] },//数字，日期
    { label: '<', tooltip: '小于', value: '<', applies: [DataType.Date, DataType.DateTime, DataType.Time, DataType.Number] as string[] },//数字，日期
    { label: '><', tooltip: '介于', value: '><', applies: [DataType.Date, DataType.DateTime, DataType.Time, DataType.Number] as string[] },//数字，日期
    { label: '⊇', tooltip: '包含', value: '⊇', applies: [DataType.Tag, DataType.Text, DataType.User] },//文本
    { label: '⊉', tooltip: '不包含', value: '⊉', applies: [DataType.Tag, DataType.Text, DataType.User] },//文本
    { label: '∃', tooltip: '非空', value: '∃', applies: null },
    { label: '∄', tooltip: '空', value: '∄', applies: null },
]