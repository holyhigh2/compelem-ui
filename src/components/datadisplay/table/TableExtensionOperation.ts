import { Constructor } from "compelem";
import { clone, each, eachRight, find, isEmpty, range, size, test, throttle, trimStart } from "myfx";
import { THRESHOLD } from "uiik";
import { FilterType, KeyboardKey } from "../../../constants";
import { beginDrag } from "../../../utils/dragSession";
import { ColumnConfigPane } from "./ColumnConfigPane";
import { getContextMenuItems } from "./contextmenu";
import { CellPos, TableEvents } from "./types";

export const CELL_CLASS_SELECTED = 'ce-table-selected-cell'
export const CELL_CLASS_SELECTED_TOP = 'ce-table-selected-cell-top'
export const CELL_CLASS_SELECTED_BOTTOM = 'ce-table-selected-cell-bottom'
export const CELL_CLASS_SELECTED_LEFT = 'ce-table-selected-cell-left'
export const CELL_CLASS_SELECTED_RIGHT = 'ce-table-selected-cell-right'

const SCROLLER_EDGE = 30

enum SelectType {
  Row = 'row',
  Col = 'col',
  All = 'all'
}

/**
 * table扩展混入，提供框选、右键菜单、键盘操作等功能
 * @methods
 * 
 * @author holyhigh2
 */
export function TableExtensionOperation<T extends Constructor<any>>(spuerClass: T) {
  return class TableExtensionOperation extends spuerClass {
    //是否开启扩展
    declare extended: boolean

    __lastStartCellPos: CellPos | null = null
    __lastEndCellPos: CellPos | null = null//被选中的单元格
    __selectedCells: Array<CellPos> = []

    leftSelectedCellColIndex: number = -1
    rightSelectedCellColIndex: number = -1
    topSelectedCellRowIndex: number = -1
    bottomSelectedCellRowIndex: number = -1


    ////////////////////////////////////////// 右键菜单
    onContextMenuSelect(obj: Record<string, any>) {
      let { item, index, el } = obj
      switch (item.id) {
        case 'copyCells':
          this.doCopy();
          break
        case 'filterByCellValue':
          this.doFilterByCellValue();
          break
        case 'copyCellsAndHeader':
          this.doCopy(true);
          break
        case 'checkRows':
          this.doCheckRows();
          break
        case 'expandRow':
          this.doExpandRow()
          break
        case 'select-row':
          this.doSelect(SelectType.Row)
          break
        case 'select-col':
          this.doSelect(SelectType.Col)
          break
        case 'select-all':
          this.doSelect(SelectType.All)
          break
        case 'fillColorByCol':
          this.doFillColorCol()
          break
      }
      this.emit('contextmenuselect', { item, index, el })
    }
    /**
     * 按坐标反查表格单元。
     *
     * 为什么不能只靠 `e.target.closest('.ce-table-cell')`：合并区里除"内容格"以外的
     * 副本格带 `pointer-events: none`（要给内容层与填充柄让路），右键 / 按下时 target
     * 会落到行容器 `ce-table-column-scroll` 上 ⇒ closest 拿不到格子 ⇒ 三行合并区只有
     * 中间那行能弹菜单，其余两行右键毫无反应。
     *
     * 为什么不用 `_getCellDom`：它定义在 `Editable`（子类），本扩展同时混入**基础
     * Table**（只读预览用的 `ce-table`），那里没有这个方法 —— 直接调会抛
     * `is not a function`。这里改用「可见行矩形 + 列矩形」反查，两套表都能用。
     *
     * 跳过 `data-row-index="-1"`（库里的**测量行**，不在可视区内）。
     */
    __cellAtPoint(e: MouseEvent): HTMLElement | null {
      const body = this.tableBody as HTMLElement | undefined
      const rows = body?.querySelectorAll('.ce-table-row')
      if (!rows || !rows.length) return null
      const x = e.clientX
      const y = e.clientY
      for (const row of Array.from(rows) as HTMLElement[]) {
        if (row.getAttribute('data-row-index') === '-1') continue
        const rb = row.getBoundingClientRect()
        if (rb.height <= 0 || y < rb.top || y > rb.bottom) continue
        const cells = row.querySelectorAll('.ce-table-cell')
        for (const cell of Array.from(cells) as HTMLElement[]) {
          const cb = cell.getBoundingClientRect()
          if (cb.width <= 0) continue
          if (x >= cb.left && x <= cb.right) return cell
        }
        return null
      }
      return null
    }

    onContextMenu(e: MouseEvent) {
      if (!this.extended) return
      let t = e.target as HTMLElement
      if (!this.tableBody.contains(t) && t !== this.tableBody) {
        e.preventDefault()
        this.contextMenu.setItems([])
        return
      }
      e.stopPropagation();

      // 合并区副本格（pointer-events:none）会让 target 落到行容器上，closest 拿不到格子
      // ⇒ 按坐标兜一层；仍拿不到才算真的按在表体外
      let cellEl = t.closest('.ce-table-cell') || this.__cellAtPoint(e)
      // 可编辑表格在表体空白处（空表的「暂无数据」区域或有数据时的行下空白）没有单元格：
      // 仍要能弹菜单用于插入行，无选区时插入会追加到表尾；依赖单元格的项在 _onContextMenu 里置灰。
      const blankEditable = !cellEl
        && typeof (this as any)._onContextMenu === 'function'
        && (this as any).contextmenu !== false
      if (!cellEl && !blankEditable) {
        e.preventDefault()
        return
      }

      if (blankEditable) {
        this.__clearSelector()
        // 基础菜单（复制 / 选择等）都依赖单元格，无单元格时一并置灰
        this.contextMenu.setItems(
          getContextMenuItems(this as any).map((it: any) =>
            it && typeof it === 'object' ? { ...it, disabled: true } : it
          )
        )
      } else {
        this.contextMenu.setItems(getContextMenuItems(this as any))
      }

      let showMenu = true;
      this.emit('contextmenu', { items: this.contextMenu.itemList, cells: this.__selectedCells, cancel: () => { showMenu = false } }, e)
      if (showMenu) {
        if (!blankEditable) this.onStartSelect(e)
        this.contextMenu.open(e)
      }
      this._onContextMenu?.({ items: this.contextMenu.itemList, cells: this.__selectedCells })
    }
    doExpandRow() {
      const row = this.renderList[this.topSelectedCellRowIndex]
      this.emit(TableEvents.Detailclick, { row, rowIndex: this.topSelectedCellRowIndex })
    }
    doCheckRows() {
      let rowKeys: string[] = []
      range(this.topSelectedCellRowIndex, this.bottomSelectedCellRowIndex + 1).forEach(rowIndex => {
        const row = this.renderList[rowIndex]
        let rowKey = row ? row[this.rowKey] : null
        rowKeys.push(rowKey)
      })

      this.toggleRowSelection(rowKeys, true)
    }
    doFilterByCellValue() {
      const colData = this.getRenderColumns()[this.leftSelectedCellColIndex]
      const row = this.renderList[this.topSelectedCellRowIndex]
      if (!colData?.prop || !row) return
      const value = row[colData.prop]
      this._setFilter(colData.prop, FilterType.Value, JSON.stringify(value === undefined ? null : value))
    }
    doFillColorCol() {
      let colData = this.getRenderColumns()[this.leftSelectedCellColIndex]
      let colEl = this._fieldMap.get(colData.prop)
      this.TableConfigPane.open(this, colData.prop, colData.dataType, ColumnConfigPane.FillColor, colEl)
      this.TableConfigPane.addFillCondition(colData.prop)
    }
    doCopy(withHeader = false) {
      let text = "";
      range(this.topSelectedCellRowIndex, this.bottomSelectedCellRowIndex + 1).forEach(rowIndex => {
        let rowText = "";
        range(this.leftSelectedCellColIndex, this.rightSelectedCellColIndex + 1).forEach(colIndex => {
          let prop = this.getRenderColumns()[colIndex].prop
          rowText += "\t" + this.__getRenderValue(prop, rowIndex)
        })
        text += "\r\n" + rowText.replace(/^\t/, '');
      })
      if (withHeader) {
        let header = ''
        range(this.leftSelectedCellColIndex, this.rightSelectedCellColIndex + 1).forEach(colIndex => {
          let prop = this.getRenderColumns()[colIndex].prop
          header += "\t" + ((this._fieldMap.get(prop)?.label) ?? prop)
        })
        text = trimStart(header) + text
      }

      if (!navigator.clipboard) {
        let input = document.createElement("textarea");
        input.value = text.replace(/^\r\n/, "");
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      } else {
        navigator.clipboard.writeText(text.replace(/^\r\n/, ""));
      }
    }
    doSelect(type: string) {
      let startColIndex = this.leftSelectedCellColIndex
      let endColIndex = this.rightSelectedCellColIndex
      let startRowIndex = this.topSelectedCellRowIndex
      let endRowIndex = this.bottomSelectedCellRowIndex

      let rcols = this.getRenderColumns()
      switch (type) {
        case SelectType.Row:
          startColIndex = 0
          endColIndex = size(rcols) - 1
          break;
        case SelectType.Col:
          startRowIndex = 0
          endRowIndex = this.renderList.length - 1
          break;
        case SelectType.All:
          startColIndex = 0
          endColIndex = size(rcols) - 1
          startRowIndex = 0
          endRowIndex = this.renderList.length - 1
          break;
        default:
          break;
      }

      let startColProp = rcols[startColIndex].prop
      let endColProp = rcols[endColIndex].prop
      let sPos = { colIndex: startColIndex, rowIndex: startRowIndex, prop: startColProp }
      let endPos = { colIndex: endColIndex, rowIndex: endRowIndex, prop: endColProp }
      this.__locateSelector(sPos, endPos)
    }
    ////////////////////////////////////////// 框选
    onStartSelect(e: MouseEvent) {
      if (!this.extended) return

      let t = e.target as HTMLElement

      let handles: any
      if (this.onBeforeSelect) {
        handles = this.onBeforeSelect(t, e)
      }
      if (handles === true) return

      let { mouseMove, mouseUp } = handles ? handles : this.__getSelectDragHandles(e)

      let startTd = t.closest<HTMLElement>('.ce-table-cell')
      if (!startTd
        && this.rightSelectedCellColIndex >= 0
        && this.bottomSelectedCellRowIndex >= 0) {
        const getCellDom = (this as any)._getCellDom
        const rbCell = (typeof getCellDom === 'function'
          ? getCellDom.call(this, this.bottomSelectedCellRowIndex, this.rightSelectedCellColIndex)
          : null) as HTMLElement | null
        const rbBox = rbCell?.getBoundingClientRect()
        if (rbCell && rbBox
          && e.clientX >= rbBox.x && e.clientX <= rbBox.x + rbBox.width
          && e.clientY >= rbBox.y && e.clientY <= rbBox.y + rbBox.height) {
          startTd = rbCell
        }
      }
      if (!startTd) {
        // 合并区副本格同样按不中内容层：在"只认右下角"那层之后再加一层通用坐标兜底
        //（仍拿不到才算真的按在空白处，此时才清空选区）
        startTd = this.__cellAtPoint(e)
      }
      if (!startTd) {
        this.__clearSelector()
        return
      }
      let contentEl = t.closest('.ce-table-cell-content')
      if (contentEl) {
        let afterContent = window.getComputedStyle(contentEl, ':after').content
        if (test(afterContent, '#@#')) {
          return
        }
      }

      let rowHeight = this.vRowHeight;
      let maxRowIndex = this.renderList.length
      let scroller = this.scroller
      let root = this.renderRoot;
      let rect = root.getBoundingClientRect();
      let sx = e.clientX, sy = e.clientY
      let posMap: Record<number, number> = {};
      let startPos = this.fixedLeftConHead.previousElementSibling ? this.fixedLeftConHead.previousElementSibling.offsetWidth : 0;
      each(this.getRenderColumns(), (c: Record<string, any>, i: number) => {
        posMap[startPos] = i;
        // 列宽以列元素的实时宽度为准：表格可被外部（fill 撑满、列宽 API）改写
        // `renderWidth`，此时缓存的列元数据 `c.width` 可能还没回写；框选坐标必须
        // 和实际渲染宽度一致，否则鼠标映射会横向偏移到右侧多列。
        const colEl = this._fieldMap.get(c.prop) as any
        const liveWidth = Number(colEl?.renderWidth ?? colEl?.width)
        const width = liveWidth > 0 ? liveWidth : Number(c.width ?? c.minWidth) || 0
        startPos += width;
      });
      let viewWidth = this.offsetWidth
      let headerHeight = this.tableHead.offsetHeight
      let headerLeft = this.fixedLeftConHead.offsetWidth
      if (this.fixedLeftConHead.previousElementSibling) {
        headerLeft += this.fixedLeftConHead.previousElementSibling.offsetWidth
      }
      let headerRight = viewWidth - this.fixedRightConHead.offsetWidth
      let startColIndex = this.getColIndex(startTd)
      let startRowIndex = this.getRowIndex(startTd)
      let startCellPos: CellPos = { colIndex: startColIndex, rowIndex: startRowIndex, prop: startTd?.getAttribute('column')! }
      let endCellPos: CellPos = { colIndex: startColIndex, rowIndex: startRowIndex, prop: startTd?.getAttribute('column')! };
      const that = this
      if (!this.__lastStartCellPos) {
        this.__lastStartCellPos = clone(startCellPos)
        this.__lastEndCellPos = clone(endCellPos)
      } else {
        if (this.__lastStartCellPos.colIndex !== startCellPos.colIndex || this.__lastStartCellPos.rowIndex !== startCellPos.rowIndex) {
          this.__lastStartCellPos = clone(startCellPos)
          this.__lastEndCellPos = clone(endCellPos)
        }
      }
      // Excel 语义：左键按下立即选中起始单元格，不等 mouseup；拖动超过阈值后由 onMove 实时扩展选区。
      // 右键保留 mouseUp 里的“点在选区内保持多格选区”分支；填充柄（onBeforeSelect 返回专属句柄）
      // 也不能在这里重置当前选区。
      if (e.button === 0 && !handles) {
        this.__locateSelector(startCellPos, endCellPos)
      }
      this.emit(TableEvents.CellsChange, { cells: this.__selectedCells, rowCount: 1, colCount: 1 })
      if (this._reStats) {
        this._reStats(1)
      }

      const throttledMove = throttle(mouseMove!, 100);
      beginDrag(this as unknown as Element, { pointerId: (this as any).__bodyPointerId, clientX: e.clientX, clientY: e.clientY }, {
        onMove: (ev) => {
          // 只响应左键拖动（与按下时 `e.button === 0` 的口径一致）
          if (ev.buttons !== 1) return
          let cx = ev.clientX,
            cy = ev.clientY;
          if (Math.abs(cx - sx) < THRESHOLD && Math.abs(cy - sy) < THRESHOLD) return;

          let xInTable = ev.clientX - rect.x
          let yInTable = ev.clientY - rect.y

          let moveX = xInTable + scroller.x;
          let moveY = yInTable + scroller.y - headerHeight;

          let colIndex = 0,
            rowIndex = Math.ceil(moveY / rowHeight) - 1;
          if (rowIndex < 0) rowIndex = 0;
          if (rowIndex >= maxRowIndex) rowIndex = maxRowIndex - 1;

          if (xInTable < headerLeft) {
            moveX = xInTable
          } else if (xInTable > headerRight) {
            moveX = moveX + that.vScrollWidth - viewWidth - scroller.x
          }
          eachRight(posMap, (v, k: number) => {
            if (moveX > k && v > colIndex) {
              colIndex = v;
              return false;
            }
          });
          endCellPos.colIndex = colIndex;
          endCellPos.rowIndex = rowIndex;
          throttledMove(ev, startCellPos, endCellPos, moveX, moveY);

          //自动边界滚动
          if (xInTable < SCROLLER_EDGE) {
            scroller.scrollXBy(-10);
          } else if (xInTable > rect.width - SCROLLER_EDGE) {
            scroller.scrollXBy(10);
          } else if (yInTable < SCROLLER_EDGE) {
            scroller.scrollYBy(-10);
          } else if (yInTable > rect.height - SCROLLER_EDGE) {
            scroller.scrollYBy(10);
          }
        },
        onEnd: () => {
          throttledMove.cancel()
          // 第 2 个占位参数保留：句柄可能来自宿主/填充柄（getFillerDragHandles），按位置取后续参数
          mouseUp(e, false, startCellPos, endCellPos);
        }
      })
    }
    __locateSelector(startPos: CellPos, endPos: CellPos) {
      let scs: CellPos[] = []
      let minR = Math.min(startPos.rowIndex, endPos.rowIndex)
      let minC = Math.min(startPos.colIndex, endPos.colIndex)
      let maxR = Math.max(startPos.rowIndex, endPos.rowIndex)
      let maxC = Math.max(startPos.colIndex, endPos.colIndex)
      range(minR, maxR + 1).forEach(r => {
        range(minC, maxC + 1).forEach(c => {
          let colProp = this.getRenderColumns()[c].prop
          scs.push({
            rowIndex: r,
            colIndex: c,
            prop: colProp,
          })
        })
      })
      this.__selectedCells = scs

      this.topSelectedCellRowIndex = minR
      this.bottomSelectedCellRowIndex = maxR
      this.leftSelectedCellColIndex = minC
      this.rightSelectedCellColIndex = maxC
      this.leftSelectedCellProp = this.getRenderColumns()[minC].prop
      this.rightSelectedCellProp = this.getRenderColumns()[maxC].prop
      this.startSelectedCellCss = '.ce-table-row[data-row-index="' + startPos.rowIndex + '"] .ce-table-cell[column="' + startPos.prop + '"]{background:inherit !important;}'

      this.__renderSelector()

      this.onSelectorChange?.()
    }
    __clearSelector() {
      this.__selectedCells = []
      this.topSelectedCellRowIndex = -1
      this.bottomSelectedCellRowIndex = -1
      this.leftSelectedCellColIndex = -1
      this.rightSelectedCellColIndex = -1
      this.leftSelectedCellProp = ''
      this.rightSelectedCellProp = ''
      this.startSelectedCellCss = ''
      this.__renderSelector()
    }
    __getSelectDragHandles(_se: MouseEvent) {
      let that = this;
      return {
        mouseMove: function (
          _moe: MouseEvent,
          startPos: CellPos,
          endPos: CellPos
        ) {
          that.__locateSelector(startPos, endPos)

          if (that.__lastEndCellPos?.colIndex !== endPos.colIndex || that.__lastEndCellPos?.rowIndex !== endPos.rowIndex) {
            let rowCount = Math.abs(endPos.rowIndex - startPos.rowIndex) + 1
            that.emit(TableEvents.CellsChange, { cells: that.__selectedCells, rowCount, colCount: Math.abs(endPos.colIndex - startPos.colIndex) + 1 })
            that.__lastEndCellPos = clone(endPos)
            if (that._reStats) {
              that._reStats(rowCount)
            }
          }
        },
        mouseUp: function (e: MouseEvent, _checking: boolean, startPos: CellPos,
          endPos: CellPos) {
          if (e.button === 2) {
            let sc = find(that.__selectedCells, (sc: any) => sc.rowIndex === startPos.rowIndex && sc.prop === startPos.prop)
            if (sc) {
              return
            }
          }

          that.__locateSelector(startPos, endPos)

          const syncSelectedCells = (that as any)._selectedCells
          if (typeof syncSelectedCells === 'function') syncSelectedCells.call(that, startPos, endPos)
        },
      };
    }
    __renderSelector() {
      let list = this.bodyCon.querySelectorAll('.ce-table-cell.' + CELL_CLASS_SELECTED)
      each(list, (el: Element) => {
        el.classList.remove(CELL_CLASS_SELECTED, CELL_CLASS_SELECTED_TOP, CELL_CLASS_SELECTED_BOTTOM, CELL_CLASS_SELECTED_LEFT, CELL_CLASS_SELECTED_RIGHT)
      })
      each(this.__selectedCells, (cell: CellPos) => {
        let el = this.bodyCon.querySelector('.ce-table-row[data-row-index="' + cell.rowIndex + '"] .ce-table-cell[column="' + cell.prop + '"]') as HTMLElement
        if (!el) return
        // 分组统计行不是明细选区，不套用选区高亮/边框
        if (el.closest('.ce-table-group-stats')) return

        el.classList.add(CELL_CLASS_SELECTED)
        if (cell.rowIndex === this.topSelectedCellRowIndex) {
          el.classList.add(CELL_CLASS_SELECTED_TOP)
        }
        if (cell.rowIndex === this.bottomSelectedCellRowIndex) {
          el.classList.add(CELL_CLASS_SELECTED_BOTTOM)
        }
        if (cell.prop === this.leftSelectedCellProp) {
          el.classList.add(CELL_CLASS_SELECTED_LEFT)
        }
        if (cell.prop === this.rightSelectedCellProp) {
          el.classList.add(CELL_CLASS_SELECTED_RIGHT)
        }
      })
    }
    _renderCellSelector(cellEl: HTMLElement, rowIndex: number, prop: string) {
      if (cellEl.classList.contains(CELL_CLASS_SELECTED)) {
        cellEl.classList.remove(CELL_CLASS_SELECTED, CELL_CLASS_SELECTED_TOP, CELL_CLASS_SELECTED_BOTTOM, CELL_CLASS_SELECTED_LEFT, CELL_CLASS_SELECTED_RIGHT)
      }
      if (cellEl.closest('.ce-table-group-stats')) return
      let sc = find(this.__selectedCells, (sc: CellPos) => sc.rowIndex === rowIndex && sc.prop === prop)
      if (sc) {
        cellEl.classList.add(CELL_CLASS_SELECTED)
        if (rowIndex === this.topSelectedCellRowIndex) {
          cellEl.classList.add(CELL_CLASS_SELECTED_TOP)
        }
        if (rowIndex === this.bottomSelectedCellRowIndex) {
          cellEl.classList.add(CELL_CLASS_SELECTED_BOTTOM)
        }
        if (prop === this.leftSelectedCellProp) {
          cellEl.classList.add(CELL_CLASS_SELECTED_LEFT)
        }
        if (prop === this.rightSelectedCellProp) {
          cellEl.classList.add(CELL_CLASS_SELECTED_RIGHT)
        }
      }
    }
    ////////////////////////////////////////// 键盘
    /**
     * 这次键盘事件是否发生在本组件**之外**的输入态里（别的输入框 / textarea /
     * contenteditable），是则全局键盘处理一律让路。
     *
     * 为什么必须有这条守卫：`onGlobalKeydown` 绑在 `document.body` 上
     * （`@event('keydown', () => document.body)`，见 `Editable.onGlobalKeydown`），
     * 整页任何位置的按键都会进来。只要表里**有选区**，宿主页面里别的输入框就会遭殃：
     *   · `Ctrl+C` 被这里改成"复制表格"（宿主输入框里的选区被抢走 ⇒ 复制不出来）；
     *   · 可打印字符被当成"开始编辑单元格"（`activeInput("")` 直接把焦点搬进表格，
     *     宿主输入框丢掉正在输入的那个字符）。
     *
     * 判定方式：沿 `composedPath()` 往外走，遇到自己就停；途中第一个"输入态"元素
     * 只要不是**本站自己的单元格编辑器**（`inputCell`），即判为外部输入态。
     * 用 `composedPath` 而不是 `document.activeElement`：后者在外层只能拿到宿主
     * 元素（如 `ce-input` 的多行模式），真实焦点在内层 `<textarea>` 上。
     */
    __isForeignEditableKey(e: KeyboardEvent): boolean {
      const path: EventTarget[] =
        typeof (e as any).composedPath === "function" ? ((e as any).composedPath() as EventTarget[]) : []
      // `inputCell` 只存在于 Editable 一侧（Table 没有编辑框）⇒ 宽容取值
      const own = (this as any).inputCell as HTMLElement | null | undefined
      for (const node of path) {
        if ((node as any) === this) break
        const el = node as HTMLElement
        if (!el || !el.tagName) continue
        // 本站自己的单元格编辑器：放行（表内编辑态照旧由各自的 if 链处理）
        if (own && el === own) break
        const tag = el.tagName
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable) return true
      }
      return false
    }
    onGlobalKeydown(e: KeyboardEvent) {
      // 表外输入态（AI 输入框 / 公式栏 / 设置对话框…）里按键不属于表格
      if (this.__isForeignEditableKey(e)) return
      if (isEmpty(this.__selectedCells)) return

      if (e.ctrlKey && e.key.toLocaleLowerCase() === "c") {
        this.doCopy();
      } else if (e.ctrlKey && e.key === KeyboardKey.Backspace) {
        this.doSelect(SelectType.Col)
      } else if (e.shiftKey && e.key === KeyboardKey.Backspace) {
        this.doSelect(SelectType.Row)
      } else if (e.ctrlKey && e.key.toLocaleLowerCase() === "a") {
        this.doSelect(SelectType.All)
      }
    }
    ////////////////////////////////////////// API
    getSelectionRange() {
      return {
        topLeft: {
          rowIndex: this.topSelectedCellRowIndex,
          colIndex: this.leftSelectedCellColIndex,
          prop: this.getRenderColumns()[this.leftSelectedCellColIndex].prop
        },
        bottomRight: {
          rowIndex: this.bottomSelectedCellRowIndex,
          colIndex: this.rightSelectedCellColIndex,
          prop: this.getRenderColumns()[this.rightSelectedCellColIndex].prop
        }
      }
    }
  }
}