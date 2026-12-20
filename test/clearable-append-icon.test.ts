import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-input'
import '../.generated/entries/ce-input-mask'
import '../.generated/entries/ce-input-number'
import '../.generated/entries/ce-input-time'
import '../.generated/entries/ce-input-time-range'
import '../.generated/entries/ce-input-date'
import '../.generated/entries/ce-input-date-range'
import '../.generated/entries/ce-select'
import '../.generated/entries/ce-input-tag'
import '../.generated/entries/ce-tag'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-overlay'
import '../.generated/entries/ce-list-picker'
import '../.generated/entries/ce-row'
import '../.generated/entries/ce-col'
import '../.generated/entries/ce-card'
import '../.generated/entries/ce-divider'
import '../.generated/entries/ce-button'
import '../.generated/entries/ce-loop-list'
import { nextFrame } from './helpers'

const flush = async (times = 3) => {
  for (let i = 0; i < times; i++) await nextFrame()
}

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as any
}

/** 递归 dq：穿过所有 shadowRoot（含投影前仍留在宿主 shadow 内的 slot 内容） */
function deepAll(root: any, sel: string, out: any[] = []): any[] {
  if (!root) return out
  for (const el of root.querySelectorAll(sel)) out.push(el)
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) deepAll(el.shadowRoot, sel, out)
  }
  return out
}

/** show 指令以行内 display:none 隐藏，沿 composed 树逐级检查 */
function isShown(el: any): boolean {
  let n: any = el
  while (n && n.nodeType === 1) {
    if (n.hidden || n.style?.display === 'none' || n.style?.visibility === 'hidden') return false
    n = n.parentElement || n.getRootNode?.()?.host
  }
  return true
}

/** 排除清除 X 本身，剩下的尾部触发图标（时钟/日历/箭头/步进器） */
const trailingIcons = (el: any, sel = 'ce-icon') =>
  deepAll(el.shadowRoot, sel).filter((i) => !i.classList.contains('ce-input-close'))
const shownTrailingIcons = (el: any, sel = 'ce-icon') => trailingIcons(el, sel).filter(isShown)

describe('clearable 时尾部触发图标让位给清除 X', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('ce-input-time：clearable 有值隐藏时钟，清空恢复；未开启 clearable 始终显示', async () => {
    const el = mount(`<ce-input-time clearable value="12:30:00"></ce-input-time>`)
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(0)

    el.value = ''
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(1)

    el.clearable = false
    el.value = '12:30:00'
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(1)
  })

  it('ce-input-time-range：任意一端有值即隐藏两端时钟，空值恢复；未开启 clearable 始终显示', async () => {
    const el = mount(`<ce-input-time-range value='["09:00:00","18:00:00"]'></ce-input-time-range>`)
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(0)

    // 仅一端有值也必须隐藏
    el.value = ['09:00:00', '']
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(0)

    el.value = ['', '']
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(2)

    el.clearable = false
    el.value = ['09:00:00', '']
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(2)
  })

  it('ce-input-date：clearable 有值隐藏日历，清空恢复；未开启 clearable 始终显示', async () => {
    const el = mount(`<ce-input-date clearable value="2025-06-15"></ce-input-date>`)
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(0)

    el.value = ''
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(1)

    el.clearable = false
    el.value = '2025-06-15'
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(1)
  })

  it('ce-input-date-range：任意一端有值即隐藏日历，空值显示；未开启 clearable 始终显示', async () => {
    const el = mount(`<ce-input-date-range></ce-input-date-range>`)
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(1)

    // 仅左端有值：右端日历也不能留着
    el.value = ['2025-06-01', '']
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(0)

    const empty = mount(`<ce-input-date-range></ce-input-date-range>`)
    await flush()
    expect(shownTrailingIcons(empty)).toHaveLength(1)

    const off = mount(`<ce-input-date-range></ce-input-date-range>`)
    off.clearable = false
    off.value = ['2025-06-01', '']
    await flush()
    expect(shownTrailingIcons(off)).toHaveLength(1)
  })

  it('ce-input-date-range dual：两端都空时各显示日历，任意一端有值两个都隐藏', async () => {
    const el = mount(`<ce-input-date-range dual></ce-input-date-range>`)
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(2)

    el.value = ['', '2025-06-15']
    await flush()
    expect(shownTrailingIcons(el)).toHaveLength(0)
  })

  it('ce-input-number：control + clearable 有值隐藏步进器，空值恢复；未开启 clearable 始终显示', async () => {
    const el = mount(`<ce-input-number control clearable value="3"></ce-input-number>`)
    await flush()
    expect(shownTrailingIcons(el, '.ce-input-control')).toHaveLength(0)

    el.clear()
    await flush()
    expect(shownTrailingIcons(el, '.ce-input-control')).toHaveLength(1)

    el.clearable = false
    el.value = 3
    await flush()
    expect(shownTrailingIcons(el, '.ce-input-control')).toHaveLength(1)
  })

  it('ce-select multiple + clearable：空数组时箭头仍显示，有选项时隐藏', async () => {
    const el = mount(`<ce-select multiple clearable></ce-select>`)
    el.updateProps({ data: [{ value: 'a', label: '甲' }], value: [] })
    await flush()
    expect(shownTrailingIcons(el, '.ce-form-select-caret')).toHaveLength(1)

    el.value = ['a']
    await flush()
    expect(shownTrailingIcons(el, '.ce-form-select-caret')).toHaveLength(0)
  })
})