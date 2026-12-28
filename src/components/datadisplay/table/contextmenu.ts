import { isString, size } from "myfx";
import { BlankRow } from "../../../icons/defs/BlankRow";
import { CheckSquareSolid } from "../../../icons/defs/CheckSquareSolid";
import { ClearContent } from "../../../icons/defs/ClearContent";
import { CopySelect } from "../../../icons/defs/CopySelect";
import { CopySelectFill } from "../../../icons/defs/CopySelectFill";
import { DeleteRow } from "../../../icons/defs/DeleteRow";
import { ExpandDiagonal } from "../../../icons/defs/ExpandDiagonal";
import { FillColor } from "../../../icons/defs/FillColor";
import { FilterListLight } from "../../../icons/defs/FilterListLight";
import { Paste } from "../../../icons/defs/Paste";
import { Select } from "../../../icons/defs/Select";
import { SelectAllDuo } from "../../../icons/defs/SelectAllDuo";
import { Editable } from "./Editable";
import { Table } from "./Table";
import { ColumnProp } from "./types";
import { t } from "../../../locale";

/**
 * 右键菜单
 */
export function getMenuItems(table: Editable) {
    return [
        {
            id: 'paste',
            cellNeed: true,
            text: t('table.menu.paste'),
            iconSvg: Paste,
            hotKey: ["ctrl", "v"]
        },
        null,
        {
            text: t('table.menu.insertRow'),
            separate: true,
            children: [
                {
                    text: table.insertAbove.bind(table),
                    iconClass: "bi bi-layer-forward",
                    insert: 'above',
                },
                {
                    text: table.insertUnder.bind(table),
                    iconClass: "bi bi-layer-backward",
                    insert: 'under',
                },
            ],
            insert: 'under',
        },
        {
            text: t('table.menu.deleteRow'),
            children: [
                {
                    id: 'deleteRow',
                    text: t('table.menu.deleteRow'),
                    iconSvg: DeleteRow,
                },
                {
                    id: 'blankRow',
                    text: t('table.menu.blankRow'),
                    iconSvg: BlankRow,
                },
            ],
            cellNeed: true,
        },
        {
            id: 'clearContent',
            cellNeed: true,
            text: t('table.menu.clearContent'),
            hotKey: ["delete"],
            iconSvg: ClearContent,
        },
    ]
}

export function getContextMenuItems(table: Table) {

    let isSingleRow = table.topSelectedCellRowIndex === table.bottomSelectedCellRowIndex
    let isSingleCol = table.leftSelectedCellProp === table.rightSelectedCellProp
    let list: any[] = [
        // { id: "fillColor", text: "填色", iconSvg: "c-svg-fill-color" }
    ]
    if (table._fieldMap.has(ColumnProp.Selection) || table._fieldMap.has(ColumnProp.Index)) {
        let sCol = table._fieldMap.get(ColumnProp.Selection)
        let iCol = table._fieldMap.get(ColumnProp.Index)
        let hasIndexButton = sCol?.indexButton || iCol?.indexButton
        if (hasIndexButton || sCol) {
            if (size(list) > 0) list.push(null)
            if (hasIndexButton) {
                list.push({ id: "expandRow", text: t('table.menu.expandRow'), iconSvg: isString(hasIndexButton) ? hasIndexButton : ExpandDiagonal, disabled: !(hasIndexButton && isSingleRow) })
            }
            if (sCol) {
                list.push({ id: "checkRows", text: t('table.menu.checkRows'), iconSvg: CheckSquareSolid })
            }
        }
    }
    // 前缀组（展开行 / 勾选行）与填色 / 复制组之间的分隔符：
    // 有前缀项才补，且末项不能已经是分隔符（避免连续双分割线）。
    if (size(list) > 0 && list[list.length - 1] !== null) list.push(null)
    if (isSingleRow && isSingleCol) {
        let sCol = table._fieldMap.get(table.leftSelectedCellProp)
        if (sCol?.colorable) {
            list.push({ id: "fillColorByCol", text: t('table.menu.fillColumn'), iconSvg: FillColor })
        }
        if (sCol?.filterable)
            list.push({ id: "filterByCellValue", text: t('table.menu.filterByCellValue'), iconSvg: FilterListLight })
    }
    // 「复制单元格」组前的分隔符：同样只在前面确实有内容、且末项不是分隔符时补。
    // 没有 selection/index 列、也不 colorable 时（报表画布就是这种）list 为空，
    // 无条件 push(null) 会让菜单第一项变成分割线 —— 即“最顶部分割线上方一片空白”。
    if (size(list) > 0 && list[list.length - 1] !== null) list.push(null)
    list.push(...[
        { id: "copyCells", text: t('table.menu.copyCells'), iconSvg: CopySelect, hotKey: ["ctrl", "c"] },
        { id: "copyCellsAndHeader", text: t('table.menu.copyCellsAndHeader'), iconSvg: CopySelectFill, },
        null,
        {
            text: t('table.menu.select'), children: [
                {
                    id: 'select-row',
                    text: t('table.menu.selectRow'),
                    hotKey: ["shift", "空格"],
                    iconSvg: Select
                },
                {
                    id: 'select-col',
                    text: t('table.menu.selectCol'),
                    hotKey: ["ctrl", "空格"],
                    iconSvg: Select
                },
                {
                    id: 'select-all',
                    text: t('table.menu.selectAll'),
                    hotKey: ["ctrl", "a"],
                    iconSvg: SelectAllDuo
                },
            ],
        },
    ])
    return list
}