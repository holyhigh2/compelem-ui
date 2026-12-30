import { Constructor } from "compelem";
import { arrayToTree, clone, cloneDeep, concat, each, every, filter, filterTree, find, findTreeNode, groupBy, isEmpty, kebabCase, parseJSON, remove, size, startsWith, tail, uuid } from "myfx";
import { AlignType, FilterFunctionMap, FilterType } from "../../../constants";
import { Column } from "./Column";
import { ColumnConfigPane } from "./ColumnConfigPane";
import { ColumnFoot } from "./ColumnFoot";
import { PRIV_COL_PREF } from "./Table";
import { alignRowHeightToDevicePixel, ColumnType, ConfigType, Operation, RowHeightType, TableEvents } from "./types";

/**
 * table扩展混入，提供列头/列尾配置管理
 * @methods
 * 
 * @author holyhigh2
 */
export function TableExtensionConfig<T extends Constructor<any>>(spuerClass: T) {
  return class TableExtensionConfig extends spuerClass {
    /**
     * 这三个字段**必须**是 `declare`（纯类型声明，零运行期发射）。
     *
     * 它们的真实存储由**子类 Table** 的同名装饰器提供（`@state groupOrders` /
     * `@state groupedData` / `@state filterTreeData` —— 见
     * `Table.ts` 的 tree/分组段）。编译器把访问器装在**原型**上，读写走 `this.__s.<k>.value`。
     *
     * 若这里写成无初始化器的普通类字段，`target: ESNext` 下 `useDefineForClassFields`
     * 默认为 true，esbuild 会发射 `Object.defineProperty(this,'groupOrders',{value:undefined})`
     * —— **实例自有属性遮蔽原型访问器**：`this.groupOrders === undefined` 而
     * `this.__s.groupOrders.value` 有真值 ⇒ 分组（`table.groupOrders` 读不到，列配置面板
     * 勾不上分组）、树过滤（`arrayToTree(filterTreeData, …)` 恒得到空数组）全部静默失效。
     */
    declare groupOrders: Array<{ prop: string, condition?: string, name?: string }> | undefined
    declare groupedData: Record<string, any>[] | undefined
    declare grouping: boolean

    declare filterTreeData: Record<string, any>[] | undefined


    ////////////////////////////////////////// 列头
    doColumnHeadClick(col: Column, action: string) {
      switch (action) {
        case 'config':
          if (col.config && col.type !== ColumnType.Index && col.type !== ColumnType.Selection)
            this.TableConfigPane.open(this as any, col.prop, col.dataType, ColumnConfigPane.Config, col)
          break
        case 'clear':
          this._setSort(col.prop, null)
          break
        case 'filter':
          this.TableConfigPane.open(this as any, col.prop, col.dataType, ColumnConfigPane.Filter, col, this.__filterConditionMap[col.prop], false)
          break
      }
    }

    ////////////////////////////////////////// 列尾
    doColumnFootClick(col: ColumnFoot, action: string) {
      switch (action) {
        case 'stats':
          this._openStats(col.prop, col.dataType, col)
          break
      }
    }

    onClickTableHead(ev: PointerEvent) {
      let t = ev.target
      if (t instanceof Column) {
        let actionEl = find(ev.composedPath(), el => el instanceof Element && el.hasAttribute('data-action')) as Element
        if (!actionEl) return
        this.doColumnHeadClick(t, actionEl.getAttribute('data-action')!)
      }
    }
    onClickTableFoot(ev: PointerEvent) {
      let t = ev.target
      if (t instanceof ColumnFoot) {
        let actionEl = find(ev.composedPath(), el => el instanceof Element && el.hasAttribute('data-action')) as Element
        if (!actionEl) return
        this.doColumnFootClick(t, actionEl.getAttribute('data-action')!)
      }
    }

    /////////////////////////////////////////////////// configs
    __rowHeightType: string
    _setRowHeightType(rowHeightType: string, silent = false) {
      // 性能：`this.vRowHeight = h` 走 @state setter，**同值赋值会被 setterValue 的
      //    `Object.is` 短路**（连派发都不会发生）。
      //    tableBar 同步始终执行；公开事件（rowheightchange / configchange）仅在用户经
      //    工具条改行高时派发——内部同步（mounted / density 切换 / rowHeight 回退 / setConfig
      //    恢复）传 silent，避免宿主把非用户动作当成行高配置持久化。
      const typeChanged = this.__rowHeightType !== rowHeightType
      this.__rowHeightType = rowHeightType
      let h: number
        switch (rowHeightType) {
          case RowHeightType.Compact:
            h = this.__fontSize * 1.5 + this.__fontSize * 0.5 /* padding */
            break;
          case RowHeightType.Medium:
            h = this.__fontSize * 1.5 + this.__fontSize * 0.75 /* padding */
            break;
          case RowHeightType.Loose:
            h = this.__fontSize * 1.5 + this.__fontSize * 1.25 /* padding */
            break;
          default:
            // 非三档（如应用侧覆写后的 'custom'）：保持当前行高不变
            h = this.vRowHeight
            break;
        }
      // 行高 = 正文字号 ×(1.5 + padding 系数)：compact 2.0× / medium 2.25× / loose 2.75×
      // （14px 下 28 / 31.5 / 38.5）。只保留一个触控下限，不用绝对 36px 兜底：那会让
      // 14px 根字号下出现 14px 的字配 36px 的行，行内余量随字号变小而变大。
      if (h < 26) {
        h = 26
      }
      // 31.5px 等小数行高在 125%/150% 缩放下会落到非整数物理像素，导致行边框被抗锯齿冲淡或盖掉；
      // 对齐到整数设备像素后再写入虚拟列表和 --table-row-height。
      h = alignRowHeightToDevicePixel(h)
      const heightChanged = this.vRowHeight !== h
      this.vRowHeight = h
      this.__onRowHeightChange(rowHeightType, silent)
      if (!silent) {
        this.emit(TableEvents.ConfigChange, { type: ConfigType.RowHeight })
      }
      if (typeChanged || heightChanged) this.forceUpdate()
    }

    _setSort(prop: string, sort: string | null, cancelEmit = false) {
      super._setSort(prop, sort, cancelEmit)
      this.nextTick(() => {
        this.refreshView()
      })
    }
    _clearSort() {
      super._clearSort()
      if (this.groupedData) {
        this.__groupData()
      }
      this.refreshRenderSeed = Math.random()
      this.nextTick(() => {
        this.refreshView()
      })
    }
    _removeFix(prop: string) {
      remove(this.TableConfigPane.configSettingsMap[prop], x => x === Operation.Freeze)
    }
    /////////////////////////////////////////////////// filters
    //仅供列调用
    _openFilter(prop: string, dataType: string, btn: HTMLElement, side = false) {
      this.TableConfigPane.open(this, prop, dataType, ColumnConfigPane.Filter, btn, this.__filterConditionMap[prop], side)
    }
    _setFilter(prop: string, filter: null | FilterType, filterCondition: string, cancelEmit = false) {
      super._setFilter(prop, filter, filterCondition, cancelEmit, function (this: any, __baseFilter: any) {
        if (this.tree || this.grouping) {
          this.__doFilterTree()

          if (this.groupedData) {
            //更新分组数据
            this.__groupData()
          }
        } else {
          __baseFilter?.call(this)
        }
      })

      this.refreshRenderSeed = Math.random()
      this.nextTick(() => {
        this.resetVirtualList()
        this.scroller.calcBounding()

        this.TableConfigPane.onStat(this)
        this.refreshView()
      })
    }
    __doFilterTree() {
      if (size(this.__filterMap) > 0 || size(this.__filterFillMap) > 0) {
        const pidMap: Record<string, any> = []
        let filterTreeData = filterTree(this.groupedData || this.innerData, (node, parentNode, chain) => {
          // 分组根节点由匹配到的明细行链式带入，不能直接参与条件判断：
          // 否则空值条件（如「未填写」）会因根节点缺少业务字段而命中，保留整组/空组。
          if (this.grouping && node._groupRoot) return false
          let rs = every(this.__filterMap, (fType: string, k: string) => {
            const f = FilterFunctionMap[fType]
            let value: string | Record<string, any> = this.__filterConditionMap[k]!
            try {
              value = parseJSON(value + "")
            } catch (error) { }
            return f(node, k, value!)
          })
          if (rs) {
            rs = every(this.__filterFillMap as any, (fType: FilterType, k: string) => {
              const f = FilterFunctionMap[fType]
              return f ? f(node, k, '') : true
            })
          }
          if (rs) {
            let p = chain[0]
            if (p) {
              pidMap[p[this.rowKey]] = null
              each(tail(chain), c => {
                pidMap[c[this.rowKey]] = p[this.rowKey] ?? null
                p = c
              })
            }

            pidMap[node[this.rowKey]] = p ? p[this.rowKey] ?? null : null
          }
          return rs
        })
        filterTreeData.forEach(fd => fd.pid = pidMap[fd[this.rowKey]])
        const td = arrayToTree(filterTreeData, 'id', 'pid')
        this.filterTreeData = td
      } else {
        this.filterTreeData = undefined
      }
    }
    _clearFilterData() {
      super._clearFilterData()
      this.filterTreeData = undefined
    }
    _clearFilter() {
      super._clearFilter()

      this.refreshRenderSeed = Math.random()
      this.nextTick(() => {
        this.resetVirtualList()
        this.scroller.calcBounding()
        this.refreshView()
      })
    }
    /////////////////////////////////////////////////// group
    /** 按当前 innerData / groupOrders 生成分组根数据（不依赖 renderList 求值时序） */
    __buildGroupedData() {
      const orders = this.groupOrders
      if (!orders?.length) return
      const firstColProp = filter<Record<string, any>>(this.allColumns, (c: any) => !startsWith(c.prop, PRIV_COL_PREF))[0]?.prop
      if (!firstColProp) return
      this.groupRootColProp = firstColProp
      this.groupedData = this.__groupList(this.innerData, clone(orders), firstColProp)
      this.grouping = true
    }
    __groupData() {
      if (!this.grouping || !this.groupOrders) return

      const firstColProp = filter<Record<string, any>>(this.allColumns, (c: any) => !startsWith(c.prop, PRIV_COL_PREF))[0].prop

      let groupedData: typeof this.data = this.__groupList(this.innerData, clone(this.groupOrders), firstColProp)

      this.groupedData = groupedData
    }
    __groupList(list: typeof this.data, groupColProps: typeof this.groupOrders, rootColProp: string) {
      if (isEmpty(groupColProps)) return list

      // shift() 会真的消费掉分组列，必须保留调用，只解构用到的 prop
      let { prop } = groupColProps!.shift()!
      let grouped = groupBy(list, prop)
      const groupedData: typeof this.data = []
      each(grouped, (subList: typeof this.data, key) => {
        const subGroupedData = size(groupColProps) > 0 ? this.__groupList(subList, concat(groupColProps), rootColProp) : subList
        let id = findTreeNode(this.groupedData!, row => row._groupCol === prop && row[prop] === key)?.id
        if (!id) {
          id = uuid()
          this.groupedRootIds.push(id)
        }
        if (key == 'undefined' || key == 'null') {
          key = ''
        }
        const root = { [prop]: key, children: subGroupedData, [this.rowKey]: id, _groupRoot: true, _groupCol: prop }
        groupedData.push(root)
      })
      return groupedData
    }
    //操作列/条专用
    _toggleGroupColumn(colProp: string) {
      let columns = clone(this.groupOrders ?? [])
      if (columns.findIndex(c => c.prop === colProp) >= 0) {
        remove(columns, c => c.prop === colProp)
      } else {
        columns.push({ prop: colProp, name: this._fieldMap.get(colProp)?.label })
      }
      this.setGroup(columns)
    }
    setGroup(columns: Array<{ prop: string, condition?: string, name?: string }>, cancelEmit = false) {
      if (import.meta.env?.DEV) {
        if (this.tree) {
          console.warn(`Cannot to group data in 'Tree' mode`)
          return
        }
      }

      this.groupOrders = columns
      this.grouping = false

      if (this.showFooter)
        this.TableConfigPane.onStat(this)

      this.nextTick(() => {
        // 显式生成分组根数据再展开：groupedData 原本只在 renderList 分组分支赋值，
        // 且 renderList 受响应式批处理影响可能读到旧缓存，导致 expandToLevel 面对空数据、
        // 分组根节点永远保持折叠（只显示分组行、无子记录）
        if (columns.length > 0) {
          this.__buildGroupedData()
          this.__doFilterTree()
        } else {
          // 取消分组后 renderList 走 filterData 分支，不再读取 filterTreeData；
          // 若继续只调 __doFilterTree，分组期间建立的筛选不会回写到 filterData，条件就“失效”了
          this.filterTreeData = undefined
          this.groupedData = undefined
          this.__baseFilter()
        }
        this.expandToLevel(columns.length + 1)
      })

      this.__onGroupChange(clone(columns))

      if (!cancelEmit) {
        this.emit(TableEvents.ConfigChange, { type: ConfigType.Group })
      }
    }
    _clearGroupData() {
      this.groupedData = undefined
      this.groupOrders = []
      this.grouping = false
    }
    clearGroup() {
      this._clearGroupData()
      setTimeout(() => {
        this.nextTick(() => {
          this.resetVirtualList()
          this.refreshView()
        })
      }, 50)
    }
    /////////////////////////////////////////////////// align
    _setAlign(prop: string, align: string, cancelEmit = false) {
      if (align === AlignType.Justify) {
        this.columnAlign[prop] = null
      } else {
        this.columnAlign[prop] = align
      }

      this.style.setProperty('--column-align-' + kebabCase(prop.replaceAll('.', '-')), align ?? 'initial')

      let justify = 'initial'
      switch (align) {
        case 'left':
          justify = 'flex-start'
          break
        case 'right':
          justify = 'flex-end'
          break
        default:
          justify = 'center'
      }
      this.style.setProperty('--column-align-justify-' + kebabCase(prop.replaceAll('.', '-')), justify)

      this.emit(TableEvents.AlignChange, { prop, align })
      if (!cancelEmit) {
        this.emit(TableEvents.ConfigChange, { type: ConfigType.Align })
      }
    }
    /////////////////////////////////////////////////// fill color

    /////////////////////////////////////////////////// fixed
    //仅供列脚调用
    _openStats(prop: string, dataType: string, btn: HTMLElement) {
      // 列数据类型以列源为准：手写的 ce-column-foot 不带 data-type，回落文本类型会让数字列的统计指标为空
      const dt = this._fieldMap.get(prop)?.dataType || dataType
      this.TableConfigPane.open(this, prop, dt, ColumnConfigPane.Stats, btn)
    }
    onStat() {
      this.TableConfigPane.onStat(this)
    }
    getConfig() {
      return {
        fixed: { leftCount: this.fixedLeftColumns.length, rightCount: this.fixedRightColumns.length },
        sortQueue: cloneDeep(this.__sortQueue),
        filterConditions: clone(this.__filterConditionMap),
        filterMap: clone(this.__filterMap),
        filterFillMap: clone(this.__filterFillMap),
        rowHeightType: this.__rowHeightType,
        groupOrders: this.groupOrders,
        hiddenList: this._hiddenFieldList,
        alignMap: clone(this.columnAlign),
        fillColorConditions: this.fillColorConditions
      }
    }
    setConfig(config: Record<string, any> = {}) {
      if (!config) return
      if (config.fixed) {
        this.fixColumns(config.fixed.leftCount, config.fixed.rightCount, true)
      }
      if (config.hiddenList) {
        this.hideColumns(config.hiddenList, true)
      }
      if (config.rowHeightType) {
        this._setRowHeightType(config.rowHeightType, true)
      }
      if (config.groupOrders) {
        this.setGroup(config.groupOrders, true)
      }
      if (config.sortQueue) {
        this.__sortQueue = config.sortQueue
        this._setSort(uuid(), null, true) //触发更新
      }
      if (config.alignMap) {
        this.columnAlign = config.alignMap
      }
      if (config.fillColorConditions) {
        this.nextTick(() => {
          this.setFillColor(config.fillColorConditions, true)
        })
      }
      // 任一筛选字段出现即视为完整筛选快照：三张表统一按传入值或 {} 重置，避免旧配置缺少新字段时残留筛选
      if (config.filterConditions != null || config.filterMap != null || config.filterFillMap != null) {
        this.__filterConditionMap = config.filterConditions ?? {}
        this.__filterMap = config.filterMap ?? {}
        this.__filterFillMap = config.filterFillMap ?? {}
        this._setFilter(uuid(), null, '', true) //触发更新
      }

      this.nextTick(() => {
        this.refreshView()
      })
    }
  }
}