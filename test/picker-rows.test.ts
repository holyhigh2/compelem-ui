import { describe, expect, it } from 'vitest'
import { filterPickerRows, toPickerRows } from '../src/components/picker/picker-panel/rows'

const flat = [
  { value: 'a', label: 'Apple' },
  { value: 'b', label: 'Banana', disabled: true },
]

const grouped = {
  水果: [
    { value: 'apple', label: '苹果' },
    { value: 'pear', label: '梨' },
  ],
  蔬菜: [{ value: 'leek', label: '韭菜' }],
}

describe('toPickerRows', () => {
  it('数组转成纯 option 行，字段可自定义', () => {
    expect(toPickerRows(flat).map(r => r.type)).toEqual(['option', 'option'])
    const custom = toPickerRows([{ k: 'x', n: 'X 项' }], { value: 'k', label: 'n' })
    expect(custom[0]).toMatchObject({ type: 'option', option: { value: 'x', label: 'X 项' } })
  })

  it('对象转成组头 + 组内 option，空组不产生组头', () => {
    const rows = toPickerRows({ ...grouped, 空的: [] })
    expect(rows.map(r => r.type)).toEqual(['group', 'option', 'option', 'group', 'option'])
    expect(rows[0]).toMatchObject({ type: 'group', label: '水果' })
  })

  it('disabled 透传到选项', () => {
    const rows = toPickerRows(flat)
    expect((rows[1] as any).option.disabled).toBe(true)
  })
})

describe('filterPickerRows', () => {
  it('空关键字原样返回', () => {
    const rows = toPickerRows(grouped)
    expect(filterPickerRows(rows, '  ')).toBe(rows)
  })

  it('组内无命中时整组消失', () => {
    const rows = toPickerRows(grouped)
    const hit = filterPickerRows(rows, '韭')
    expect(hit.map(r => r.type)).toEqual(['group', 'option'])
    expect(hit[0]).toMatchObject({ label: '蔬菜' })
  })

  it('多个组都有命中时各自保留组头', () => {
    const rows = toPickerRows({
      甲: [{ value: 'a1', label: '梨一' }],
      乙: [{ value: 'b1', label: '梨二' }],
    })
    const hit = filterPickerRows(rows, '梨')
    expect(hit.map(r => r.type)).toEqual(['group', 'option', 'group', 'option'])
  })

  it('大小写不敏感', () => {
    const rows = toPickerRows(flat)
    expect(filterPickerRows(rows, 'APP').length).toBe(1)
  })
})
