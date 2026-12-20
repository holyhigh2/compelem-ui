import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import '../.generated/entries/ce-column'
import { Table } from '../src/components/datadisplay/table/Table'
import { ConfigType, RowHeightType, TableEvents } from '../src/components/datadisplay/table/types'
import { DataType } from '../src/constants'
import { flush } from './helpers'

/**
 * 表格大批量列的渲染开销护栏。
 *
 * jsdom 没有排版能力、`ce-table` 的列注册依赖真实 slot 时序（`Table.mounted` 里的
 * `ColumnConfigPane` 在 jsdom 下直接抛异常），所以行为验证放在浏览器探针里：
 * 100 列 / 22 行 / 2000 行数据，首屏样式+布局 161ms → 104ms，单格 JS 6.6µs → 2.8µs
 * （`SCALE` 曲线：202 列时 44.6ms → 10.9ms）。
 *
 * 这里守住会被无声改回去的三件事：跳过渲染的样式、开关的实现方式、热路径的索引查找。
 */
const root = process.cwd()
const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')

const tableSource = stripComments(readFileSync(join(root, 'src/components/datadisplay/table/Table.ts'), 'utf8'))
const spanSource = stripComments(readFileSync(join(root, 'src/components/datadisplay/table/TableExtensionSpan.ts'), 'utf8'))
const tableScss = stripComments(readFileSync(join(root, 'src/components/datadisplay/table/style.scss'), 'utf8'))

describe('ce-table 空值占位', () => {
  it('不再提供表级 emptyValue，空值只走 Column.emptyText', () => {
    const columnSource = stripComments(readFileSync(join(root, 'src/components/datadisplay/table/Column.ts'), 'utf8'))
    const typesSource = readFileSync(join(root, 'src/components/datadisplay/table/types.ts'), 'utf8')
    expect(tableSource).not.toMatch(/emptyValue/)
    expect(tableSource).toMatch(/html === '' \|\| isNil\(html\) \|\| \(typeof html === 'number' && Number\.isNaN\(html\)\)/)
    expect(tableSource).toMatch(/html = col\.emptyText \?\? ''/)
    expect(columnSource).toMatch(/@prop\(\{ type: String \}\) emptyText = ''/)
    expect(typesSource).toMatch(/emptyText\?: string;/)
  })
})

describe('ce-table 列宽盒模型', () => {
  it('列宽包含单元格内距，表头与表体不会逐列错位', () => {
    expect(tableScss).toMatch(/\.ce-table-cell\s*\{[^}]*box-sizing:\s*border-box/)
  })
})

describe('ce-table 逐格跳过渲染', () => {
  it('格子按 content-visibility: auto 跳过视口外渲染', () => {
    expect(tableScss).toMatch(/\.ce-table-cell\s*\{[^}]*content-visibility:\s*auto/)
  })

  it('关闭标记把 content-visibility 还原成 visible', () => {
    expect(tableScss).toMatch(/\.ce-table\.is-no-render-opt \.ce-table-cell\s*\{[^}]*content-visibility:\s*visible/)
  })

  it('optimizeRender 默认开启', () => {
    expect(tableSource).toMatch(/@prop optimizeRender = true/)
  })

  it('改开关只切根元素 class，不走 render', () => {
    // 写进 render 的 `classes({...})` 会让改开关触发整表重渲染
    expect(tableSource).toMatch(/@watch\('optimizeRender'[\s\S]{0,600}?renderRoot\?\.classList\.toggle\('is-no-render-opt'/)
  })
})

describe('ce-table 填充热路径', () => {
  it('_fillRow 每行只建一次格子索引，格子和内容层都走 Map 直取', () => {
    const body = tableSource.match(/_fillRow\(row: HTMLElement, rowIndex: number[^)]*\)\s*\{([\s\S]*?)\n  \}/)
    expect(body, '_fillRow 实现缺失').toBeTruthy()
    expect(body![1]).toMatch(/const cellMap = new Map<string, HTMLElement>\(\)/)
    expect(body![1]).toMatch(/const contentMap = new Map<string, HTMLElement>\(\)/)
    // 逐格 `row.querySelector('.ce-table-cell[column=…]')` 是 O(行内格子数)，100 列时最贵，
    // 不允许回退到逐格全行查找
    expect(body![1]).toMatch(/const cellEl = cellMap\.get\(c\.prop\)/)
    expect(body![1]).toMatch(/const content = contentMap\.get\(c\.prop\)/)
    expect(body![1]).not.toMatch(/row\.querySelector\('\.ce-table-cell\[column=/)
  })

  it('压测调试开关已移除，热路径不再留双轨分支', () => {
    expect(tableSource).not.toMatch(/__legacyFill|__noWindow|__noOffscreen|__noSnap|__noMaterialize/)
  })

  it('某列取不到值只跳过该格，不截断整行填充', () => {
    const body = tableSource.match(/_fillRow\(row: HTMLElement, rowIndex: number[^)]*\)\s*\{([\s\S]*?)\n  \}/)
    expect(body![1]).toMatch(/if \(!val\) continue/)
    expect(body![1]).not.toMatch(/if \(!val\) return/)
  })

  it('文本写入走 writeText（复用节点、值未变不写）', () => {
    expect(tableSource).toMatch(/writeText\(textContentEl, html\)/)
  })

  it('无合并数据时 __matchSpanStyle 直接返回', () => {
    expect(spanSource).toMatch(/if \(!this\.__hasSpan\) return/)
    expect(tableSource).toMatch(/__matchSpanStyle\(cellEl, rowIndex, c\.prop\)/)
  })

  it('合并痕迹用 SPAN_MARK 判定，不再逐格 remove 7 个 class', () => {
    expect(spanSource).toMatch(/cellEl\.hasAttribute\(SPAN_MARK\)/)
  })
})

describe('ce-table 列窗口', () => {
  it('窗口外的列在 _fillRow 里整列跳过', () => {
    expect(tableSource).toMatch(/if \(win\) \{\s*const si = this\.#scrollIdx\?\.get\(c\.prop\)/)
  })

  it('横向滚动后补当前窗口的格子', () => {
    // h 分支：行位移之后必须同步窗口，否则滚进来的列是空的
    expect(tableSource).toMatch(/rowEl\.style!\.transform = `translateX\(\$\{this\.paddingLeft - corrected\}px\)`[\s\S]{0,400}?this\.__syncColWindow\(\)/)
  })

  it('窗口化在 optimizeRender=false 时关闭（打印/导出要整表内容）', () => {
    expect(tableSource).toMatch(/#computeColWindow\(\)[^{]*\{\s*if \(!this\.optimizeRender\) return null/)
  })

  it('窗口外的格子被标记跳过渲染，并随关闭标记还原', () => {
    expect(tableScss).toMatch(/\.ce-table-cell\.is-col-offscreen\s*\{[^}]*content-visibility:\s*hidden/)
    expect(tableScss).toMatch(/\.ce-table\.is-no-render-opt \.ce-table-cell\.is-col-offscreen\s*\{[^}]*content-visibility:\s*visible/)
  })
})

describe('ce-table 横向增量补填', () => {
  it('窗口平移只补新进入的两截列', () => {
    // 整窗重填会把 dragx 的 JS 从 0.2ms 抬到 4ms；两截区间是「滚进来多少就填多少」
    expect(tableSource).toMatch(/if \(win\[0\] < old\[0\]\) ranges\.push\(\[win\[0\], Math\.min\(win\[1\], old\[0\]\)\]\)/)
    expect(tableSource).toMatch(/if \(win\[1\] > old\[1\]\) ranges\.push\(\[Math\.max\(win\[0\], old\[1\]\), win\[1\]\]\)/)
  })

  it('窗口收缩时只更新离屏标记，不重填', () => {
    expect(tableSource).toMatch(/if \(old && !ranges\.length\) \{\s*this\.__applyColOffscreen\(win\)\s*return\s*\}/)
  })

  it('_fillRow 的第三/第四个参数仍只做跳过判定', () => {
    expect(tableSource).toMatch(/if \(ranges && !inRanges\(ranges, si\)\) continue/)
  })
})

describe('ce-table 结构虚拟化', () => {
  it('物化必须在填数据之前（新进入窗口的格子还在池子里）', () => {
    const body = tableSource.match(/__syncColWindow\(\)\s*\{([\s\S]*?)\n  \}/)
    expect(body).toBeTruthy()
    const src = body![1]
    // 两处：窗口没变的早退分支（新行补物化）+ 窗口变了的主路径
    const calls = [...src.matchAll(/this\.__applyMaterialize\(/g)].map(m => m.index!)
    expect(calls.length).toBeGreaterThanOrEqual(2)
    const fill = src.indexOf('this._fillRow(')
    expect(fill).toBeGreaterThan(-1)
    for (const at of calls) expect(at).toBeLessThan(fill)
  })

  it('定位走样式表 + data-ci，不能用内联样式', () => {
    // 宿主 cellStyle 通过 style.cssText 整串覆盖格子样式，内联定位会被清掉
    expect(tableSource).toMatch(/\.ce-table-cell\[data-ci\]\{position:absolute/)
    expect(tableSource).toMatch(/cell\.dataset\.ci = String\(i\)/)
    expect(tableSource).not.toMatch(/cell\.style\.left = (?!'')/)
  })

  it('几何规则只写窗口内的列', () => {
    expect(tableSource).toMatch(/for \(let i = win\[0\]; i < end; i\+\+\)/)
  })

  it('几何失效先退出物化（池子里的格子要按列序插回）', () => {
    const body = tableSource.match(/#invalidateColWindow\(\)\s*\{([\s\S]*?)\n  \}/)
    expect(body).toBeTruthy()
    expect(body![1].indexOf('#dematerializeAll')).toBeGreaterThan(-1)
    expect(body![1].indexOf('#dematerializeAll')).toBeLessThan(body![1].indexOf('#scrollIdx = null'))
  })

  it('有横向合并时不物化（合并块跨窗口算不出宽度）', () => {
    expect(tableSource).toMatch(/const on = win != null[\s\S]{0,160}?!this\.__hasSpan/)
  })
})

describe('ce-table 甩动降级', () => {
  it('一步跨过阈值就只重定位，数据留给 scrollend', () => {
    expect(tableSource).toMatch(/const snap = this\.optimizeRender && Math\.abs\(to - prevYTo\) > SNAP_FILL_ROWS \* rowH/)
    expect(tableSource).toMatch(/if \(snap\) return/)
  })

  it('scrollend 用同步填充补上，不再叠一层防抖', () => {
    expect(tableSource).toMatch(/if \(this\.__snapPending\) \{\s*this\.__snapPending = false[\s\S]{0,120}?this\.__fillCellsNow\(\)/)
  })

  it('阈值按行数算，不按像素', () => {
    expect(tableSource).toMatch(/const SNAP_FILL_ROWS = \d+/)
  })
})

describe('ce-table 树展开动画', () => {
  it('新增行动画 wrapper 并保留最终 Y，避免固定列定位基准突变', () => {
    const body = tableSource.match(/__playTreeRowAnim\(row: HTMLElement, rowId: string\)\s*\{([\s\S]*?)\n  \}/)
    expect(body, '__playTreeRowAnim 实现缺失').toBeTruthy()
    const src = body![1]
    expect(src).toMatch(/oldY == null\)\s*\{\s*anim = row\.animate/)
    expect(src).toMatch(/\{ opacity: 0, transform: `translateY\(\$\{newY - 8\}px\)` \}/)
    expect(src).toMatch(/\{ opacity: 1, transform: `translateY\(\$\{newY\}px\)` \}/)
    expect(src).not.toMatch(/firstElementChild[\s\S]{0,80}?\.animate/)
  })
})

describe('ce-table 外部滚动同步', () => {
  it('externalScroll 隐藏内部滚动条并放行滚轮', () => {
    const scrollerSource = stripComments(readFileSync(join(root, 'src/components/datadisplay/scroller/Scroller.ts'), 'utf8'))
    expect(tableSource).toMatch(/@prop externalScroll = false/)
    expect(tableSource).toMatch(/\.scrollable="\$\{!this\.externalScroll\}"/)
    const indexSource = readFileSync(join(root, 'src/index.ts'), 'utf8')
    expect(indexSource).toMatch(/export type \{ TableRowRect \} from "\.\/components\/datadisplay\/table\/Table"/)
    expect(scrollerSource).toMatch(/if \(!this\.scrollable \|\| this\.thumbVHeight < 1\) return/)
    expect(scrollerSource).toMatch(/"is-scroll-hidden": !this\.scrollable/)
  })

  it('公开内容坐标系行几何和可见行查询', () => {
    expect(tableSource).toMatch(/getRowRects\(start = 0, end = this\.renderList\.length\): TableRowRect\[\]/)
    expect(tableSource).toMatch(/const top = rowIndex \* rowHeight/)
    expect(tableSource).toMatch(/getVisibleRows\(\): TableRowRect\[\]/)
    expect(tableSource).toMatch(/const start = Math\.max\(0, Math\.floor\(scrollTop \/ rowHeight\)\)/)
  })

  it('程序化滚动和虚拟列表刷新都通知 viewchange', () => {
    expect(tableSource).toMatch(/scrollYTo\(y: number\) \{\s*this\.scroller\?\.scrollYTo\(Math\.max\(0, y\)\)/)
    expect(tableSource).toMatch(/if \(direction === 'v'\) this\.#emitViewchange\(\)/)
    expect(tableSource).toMatch(/this\.#emitViewchange\(\)\s*\}/)
  })

  it('scrollYTo 在隐藏滚动条时仍按容器几何初始化行程', () => {
    const scrollerSource = stripComments(readFileSync(join(root, 'src/components/datadisplay/scroller/Scroller.ts'), 'utf8'))
    const body = scrollerSource.match(/scrollYTo\(to\?: number\): void \{([\s\S]*?)\n  \}/)
    expect(body).toBeTruthy()
    expect(body![1]).toMatch(/this\.totalLen = Math\.max\(0, \(this\.renderRoot\?\.offsetHeight \?\? 0\) - \(this\.hasV \? this\.size : 0\) - th\)/)
    expect(body![1]).toMatch(/this\.moveThumb\(\(to \|\| 0\) \* this\.ratioH\)/)
  })
})

describe('ce-table 树展开事件', () => {
  it('内置 caret 切换后发出 expandchange，并携带行数据和最终展开态', () => {
    if (!customElements.get('ce-table')) customElements.define('ce-table', Table)
    const table = document.createElement('ce-table') as Table
    const row = { id: 'parent', children: [{ id: 'child' }] }
    Object.defineProperties(table, {
      renderList: { value: [row], configurable: true },
      nodeKey: { value: 'id', configurable: true },
      expandedIdMap: { value: {}, configurable: true, writable: true },
    })
    table.__captureTreeAnim = () => {}
    table.__scheduleExpandRefresh = () => {}
    const emit = vi.spyOn(table, 'emit')
    const rowEl = document.createElement('div')
    rowEl.dataset.rowIndex = '0'
    const caret = document.createElement('span')
    caret.className = 'ce-table-caret'
    const icon = document.createElement('span')
    caret.append(icon)
    rowEl.append(caret)

    Table.prototype.toggleExpand.call(table, icon)

    expect(table.expandedIdMap.parent).toBe(true)
    expect(emit).toHaveBeenCalledWith(TableEvents.ExpandChange, { row, expanded: true })
  })
})

describe('ce-table link 图标与行高回退', () => {
  it('linkIcon 按 property 写入，innerHTML 里不出现 svg 属性写法', () => {
    expect(tableSource).not.toMatch(/svg="\$\{colEl\.linkIcon\}"/)
    expect(tableSource).toMatch(/iconEl\.svg = colEl\.linkIcon/)
    // 未注册时等 whenDefined 再写，不用硬延时（提前赋值会遮蔽升级后的原型访问器）
    expect(tableSource).toMatch(/customElements\.whenDefined\('ce-icon'\)/)
    expect(tableSource).not.toMatch(/setTimeout\(\(\) => \{ iconEl\.svg/)
  })

  it('布尔 link 可聚焦，Enter/空格合成 click 走 cellclick 链路', () => {
    expect(tableSource).toMatch(/ce-table-link" role="link" tabindex="0"/)
    const body = tableSource.match(/onBodyKeydown\(e: KeyboardEvent\)\s*\{([\s\S]*?)\n  \}/)
    expect(body).toBeTruthy()
    expect(body![1]).toMatch(/link\.click\(\)/)
    expect(tableSource).toMatch(/@keydown="\$\{this\.onBodyKeydown\}"/)
  })

  it('rowHeight 清零时按当前 density 重新落档', () => {
    const body = tableSource.match(/watchRowHeightProp\(nv: number\)\s*\{([\s\S]*?)\n  \}/)
    expect(body).toBeTruthy()
    expect(body![1]).toMatch(/if \(nv > 0\)/)
    expect(body![1]).toMatch(/_setRowHeightType\(rowHeightTypeForDensity\(this\.density\), true\)/)
  })
})

describe('ce-table 行高事件：内部同步静默，用户动作派发', () => {
  // 行为断言（非源码正则）：silent 内部同步只同步工具条、不派发公开事件；
  // 用户经工具条改行高（silent=false）才派发 rowheightchange + configchange。
  const makeTable = () => {
    if (!customElements.get('ce-table')) customElements.define('ce-table', Table)
    const table = document.createElement('ce-table') as any
    Object.defineProperties(table, {
      __fontSize: { value: 14, configurable: true },
      vRowHeight: { value: 0, writable: true, configurable: true },
      __rowHeightType: { value: '', writable: true, configurable: true },
      __tableBar: { value: { _onRowHeightChange: vi.fn() }, configurable: true },
      forceUpdate: { value: vi.fn(), configurable: true },
    })
    return table
  }

  it('silent 内部同步：不派发公开事件，但仍同步工具条', () => {
    const table = makeTable()
    const emit = vi.spyOn(table, 'emit')
    table._setRowHeightType(RowHeightType.Medium, true)
    expect(emit).not.toHaveBeenCalled()
    expect(table.__tableBar._onRowHeightChange).toHaveBeenCalledWith(RowHeightType.Medium)
    expect(table.vRowHeight).toBeCloseTo(31.5)
  })

  it('用户动作（silent=false）：派发 rowheightchange 与 configchange{rowheight}', () => {
    const table = makeTable()
    const emit = vi.spyOn(table, 'emit')
    table._setRowHeightType(RowHeightType.Loose)
    expect(emit).toHaveBeenCalledWith(TableEvents.RowHeightChange, { type: RowHeightType.Loose })
    expect(emit).toHaveBeenCalledWith(TableEvents.ConfigChange, { type: ConfigType.RowHeight })
    expect(table.__tableBar._onRowHeightChange).toHaveBeenCalledWith(RowHeightType.Loose)
  })
})

describe('ce-column 链接属性变更触发重填', () => {
  it('linkIcon 变更经 watch 调用 _updateColumnStyleD（内含 refreshView）', async () => {
    const col = document.createElement('ce-column') as any
    col.prop = 'name'
    document.body.append(col)
    await flush()
    // 列挂载后才会解析 tableRef；无父表时为空，这里注入桩以观察 watch 是否触发重填
    col.tableRef = { _updateColumnStyleD: vi.fn(), _hiddenFieldList: [] }
    col.linkIcon = 'c-svg-open-new-window'
    await flush()
    expect(col.tableRef._updateColumnStyleD).toHaveBeenCalled()
    document.body.innerHTML = ''
  })
})

describe('ce-scroller 滚动顺序', () => {
  const scrollerSource = stripComments(readFileSync(join(root, 'src/components/datadisplay/scroller/Scroller.ts'), 'utf8'))

  it('先落原生滚动位置再派发 scroll', () => {
    // 反过来写会在监听者改完大批 transform 之后强制一次 style + layout
    expect(scrollerSource).toMatch(/const prevTop = this\.contentWrapper\.scrollTop\s*this\.contentWrapper\.scrollTop = scrollTo\s*this\.emit\('scroll'/)
    expect(scrollerSource).toMatch(/if \(!doScroll\) this\.contentWrapper\.scrollTop = prevTop/)
  })
})

describe('ce-table 单元格格式化统一口径', () => {
  const makeTable = (col: any, row: any) => {
    if (!customElements.get('ce-table')) customElements.define('ce-table', Table)
    const table = document.createElement('ce-table') as any
    Object.defineProperties(table, {
      renderList: { value: [row], configurable: true },
      rowKey: { value: 'id', configurable: true },
      _fieldMap: { value: new Map([['t', col]]), configurable: true },
    })
    return table
  }

  it('数字时间戳在编辑/复制取值路径原样保留，不再误走 formatDate', () => {
    const table = makeTable({ dataType: DataType.DateTime, pattern: 'yyyy-MM-dd HH:mm' }, { id: 'r1', t: 1700000000000 })
    expect(table.__getRenderValue('t', 0)).toBe(1700000000000)
  })

  it('hideZero 在 pattern 格式化前生效，0 值走列级占位', () => {
    const table = makeTable({ dataType: DataType.Number, pattern: '###.00', hideZero: true, emptyText: '-' }, { id: 'r1', t: 0 })
    expect(table.__getRenderValue('t', 0)).toBe('-')
  })

  it('_getCellValue 与 __getRenderValue 共用同一格式化实现', () => {
    expect(tableSource).toMatch(/#formatCellValue\(col: Column, val: string, isHtml = false\)/)
    expect(tableSource).toMatch(/rs = this\.#formatCellValue\(colEl, rs\)/)
    expect(tableSource).toMatch(/html = this\.#formatCellValue\(col, html, isHtml\)/)
  })

  it('rowHeight/vRowHeight 同轮变更只重建一次虚拟列表', () => {
    expect(tableSource).toMatch(/#queueResetVirtualList\(\) \{\s*if \(this\.#resetVListPending\) return/)
    const body = tableSource.match(/watchRowHeightProp\(nv: number\)\s*\{([\s\S]*?)\n  \}/)
    expect(body![1]).toMatch(/this\.#queueResetVirtualList\(\)/)
  })
})
