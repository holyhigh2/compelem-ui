import { describe, expect, it } from 'vitest'
import { moveIndex } from '../src/components/picker/picker-panel/move'

const rows = (...disabled: Array<boolean>) => disabled.map((flag, i) => ({ disabled: flag, i }))

describe('moveIndex', () => {
  it('正负方向循环移动', () => {
    const items = rows(false, false, false)
    expect(moveIndex(items, 0, 1)).toBe(1)
    expect(moveIndex(items, 2, 1)).toBe(0)
    expect(moveIndex(items, 0, -1)).toBe(2)
    expect(moveIndex(items, 1, 2)).toBe(0)
  })

  it('from = -1 表示起点之前：向下落到首项、向上落到末项', () => {
    const items = rows(false, false, false)
    expect(moveIndex(items, -1, 1)).toBe(0)
    expect(moveIndex(items, 0, -1)).toBe(2)
  })

  it('跳过禁用项，连续移动按步数累计', () => {
    const items = rows(false, true, false, true, false)
    expect(moveIndex(items, 0, 1)).toBe(2)
    expect(moveIndex(items, 0, 2)).toBe(4)
    expect(moveIndex(items, 4, 1)).toBe(0)
  })

  it('全部禁用时返回 -1', () => {
    expect(moveIndex(rows(true, true), 0, 1)).toBe(-1)
    expect(moveIndex(rows(true), -1, 1)).toBe(-1)
  })

  it('空列表与 0 步的退化情形', () => {
    expect(moveIndex([], 0, 1)).toBe(-1)
    expect(moveIndex(rows(false, false), 1, 0)).toBe(1)
  })
})
