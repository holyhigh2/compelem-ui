import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-grid'
import '../.generated/entries/ce-row'
import '../.generated/entries/ce-col'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-row 自定义列轨道', () => {
  it('columns 设置轨道并让列按 DOM 顺序自动排列', async () => {
    const grid = document.createElement('ce-grid') as any
    grid.innerHTML = '<ce-row columns="minmax(0, 1fr) minmax(320px, 1fr)" gap="16"><ce-col>左</ce-col><ce-col>右</ce-col></ce-row>'
    document.body.append(grid)
    await new Promise(resolve => setTimeout(resolve, 20))

    const row = grid.querySelector('ce-row') as any
    expect(row.style.getPropertyValue('--ce-row-columns-default')).toBe('minmax(0, 1fr) minmax(320px, 1fr)')
    expect(row.style.gridTemplateColumns).toBe('')
    expect(row.hasAttribute('custom-columns')).toBe(true)

    row.style.setProperty('--ce-row-columns', 'repeat(2, minmax(0, 1fr))')
    expect(row.style.getPropertyValue('--ce-row-columns')).toBe('repeat(2, minmax(0, 1fr))')

    row.columns = ''
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(row.style.getPropertyValue('--ce-row-columns-default')).toBe('')
    expect(row.hasAttribute('custom-columns')).toBe(false)
  })
})
