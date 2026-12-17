import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-list'
import '../.generated/entries/ce-list-item'
import '../.generated/entries/ce-tree'
import '../.generated/entries/ce-config-provider'
import '../.generated/entries/ce-form'
import '../.generated/entries/ce-form-item'
import { DENSITY_TOKENS, normalizeDensity } from '../src/base/Appearance'
import { RowHeightType, rowHeightTypeForDensity } from '../src/components/datadisplay/table/types'
import { flush } from './helpers'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('density 库级密度轴', () => {
  it('三档 token 与非法值回落', () => {
    expect(normalizeDensity(undefined)).toBe('default')
    expect(normalizeDensity('weird')).toBe('default')
    expect(DENSITY_TOKENS.compact.rowMinHeight).toBe('1.75em')
    expect(DENSITY_TOKENS.default.rowMinHeight).toBe('2em')
    expect(DENSITY_TOKENS.loose.rowMinHeight).toBe('2.5em')
    expect(DENSITY_TOKENS.default.itemGap).toBe('var(--ce-space-0-5)')
    expect(DENSITY_TOKENS.loose.itemGap).toBe('var(--ce-space-1)')
  })

  it('Table 行高档位映射：density 三档兼容旧 medium 别名', () => {
    expect(rowHeightTypeForDensity('compact')).toBe(RowHeightType.Compact)
    expect(rowHeightTypeForDensity('default')).toBe(RowHeightType.Medium)
    expect(rowHeightTypeForDensity('loose')).toBe(RowHeightType.Loose)
    expect(rowHeightTypeForDensity('unknown')).toBe(RowHeightType.Medium)
  })

  it('ce-menu 把 density 写入宿主 CSS 变量', async () => {
    const menu = document.createElement('ce-menu') as any
    menu.setAttribute('inline', '')
    menu.setAttribute('density', 'compact')
    menu.items = [{ text: '甲' }, { text: '乙' }]
    document.body.append(menu)
    await flush()
    expect(menu.style.getPropertyValue('--ce-density-row-min-height')).toBe('1.75em')

    menu.density = 'loose'
    await flush()
    expect(menu.style.getPropertyValue('--ce-density-row-min-height')).toBe('2.5em')
    expect(menu.style.getPropertyValue('--ce-density-item-gap')).toBe('var(--ce-space-1)')
  })

  it('ce-list 把 density 下发给子 ce-list-item，并输出行高下限变量', async () => {
    const list = document.createElement('ce-list') as any
    list.setAttribute('density', 'loose')
    const item = document.createElement('ce-list-item') as any
    item.setAttribute('heading', '行一')
    list.append(item)
    document.body.append(list)
    await flush()

    expect(item.density).toBe('loose')
    expect(item.style.getPropertyValue('--list-item-min-height')).toContain('+ 8px')
  })

  it('ListItem 公开 token --ce-list-item-min-height 不被内联占用，外部覆盖在密度切换后仍生效', async () => {
    const item = document.createElement('ce-list-item') as any
    item.setAttribute('heading', '行一')
    item.setAttribute('density', 'loose')
    document.body.append(item)
    await flush()
    expect(item.style.getPropertyValue('--ce-list-item-min-height')).toBe('')

    item.style.setProperty('--ce-list-item-min-height', '60px')
    item.density = 'compact'
    await flush()
    expect(item.style.getPropertyValue('--ce-list-item-min-height')).toBe('60px')
    expect(item.style.getPropertyValue('--list-item-min-height')).toContain('- 4px')
  })

  it('ce-tree 行高随 density 走 28/32/40，rowHeight 显式设置优先', async () => {
    const tree = document.createElement('ce-tree') as any
    tree.setAttribute('density', 'compact')
    tree.data = []
    document.body.append(tree)
    await flush()
    expect(tree.rowSize).toBe(28)

    tree.density = 'loose'
    await flush()
    expect(tree.rowSize).toBe(40)

    tree.rowHeight = 52
    await flush()
    expect(tree.rowSize).toBe(52)
  })

  it('ce-form 把 density 下发给 ce-form-item，变量与宿主属性同口径（含切回 default）', async () => {
    const form = document.createElement('ce-form') as any
    form.setAttribute('density', 'compact')
    form.innerHTML = '<ce-form-item label="甲"></ce-form-item>'
    document.body.append(form)
    await flush()
    const item = form.querySelector('ce-form-item') as any
    expect(item.getAttribute('density')).toBe('compact')
    expect(item.style.getPropertyValue('--ce-density-form-item-gap')).toBe('var(--ce-space-3)')

    form.density = 'loose'
    await flush()
    expect(item.getAttribute('density')).toBe('loose')
    expect(item.style.getPropertyValue('--ce-density-form-item-gap')).toBe('var(--ce-space-6)')

    form.density = 'default'
    await flush()
    expect(item.getAttribute('density')).toBe('default')
    expect(item.style.getPropertyValue('--ce-density-form-item-gap')).toBe('var(--ce-space-4)')
  })

  it('ce-form 非法 density 归一化为 default 后再落宿主属性', async () => {
    const form = document.createElement('ce-form') as any
    form.setAttribute('density', 'weird')
    document.body.append(form)
    await flush()
    expect(form.getAttribute('density')).toBe('default')
    expect(form.style.getPropertyValue('--ce-density-form-item-gap')).toBe('var(--ce-space-4)')
  })

  it('ce-form-item 单独使用时非法 density 也归一化写回宿主属性', async () => {
    const item = document.createElement('ce-form-item') as any
    item.setAttribute('density', 'weird')
    document.body.append(item)
    await flush()
    expect(item.getAttribute('density')).toBe('default')
    expect(item.style.getPropertyValue('--ce-density-form-item-gap')).toBe('var(--ce-space-4)')
  })

  it('ce-config-provider density 作为默认值，不覆盖组件显式值', async () => {
    document.body.innerHTML = `
      <ce-config-provider density="compact">
        <ce-menu id="inherit" inline></ce-menu>
        <ce-menu id="explicit" inline density="loose"></ce-menu>
      </ce-config-provider>
    `
    await flush()
    const inherit = document.querySelector('#inherit') as any
    const explicit = document.querySelector('#explicit') as any
    expect(inherit.density).toBe('compact')
    expect(explicit.density).toBe('loose')
    expect(inherit.style.getPropertyValue('--ce-density-row-min-height')).toBe('1.75em')
    expect(explicit.style.getPropertyValue('--ce-density-row-min-height')).toBe('2.5em')
  })
})
