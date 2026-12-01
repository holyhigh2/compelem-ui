import { describe, expect, it } from 'vitest'
import { ensurePx } from '../src/utils/utils'

describe('ensurePx', () => {
  it('数字：追加 px，0 保持不变', () => {
    expect(ensurePx(16)).toBe('16px')
    expect(ensurePx(0)).toBe('0')
    expect(ensurePx(-2)).toBe('-2px')
  })

  it('纯数字字符串：追加 px', () => {
    expect(ensurePx('16')).toBe('16px')
    expect(ensurePx('0.5')).toBe('0.5px')
    expect(ensurePx('-2')).toBe('-2px')
  })

  it('已有单位或关键字：原样返回', () => {
    for (const v of ['280px', '1.5rem', '2em', '50%', '100vw', '0', 'auto', 'inherit']) {
      expect(ensurePx(v), v).toBe(v)
    }
  })

  it('CSS 函数值：整体透传，不追加 px', () => {
    for (const v of [
      'min(720px, 100vw)',
      'max(200px, 50%)',
      'clamp(200px, 50%, 400px)',
      'calc(100% - 20px)',
      'var(--drawer-width)',
      'var(--drawer-width, min(720px, 100vw))',
      'env(safe-area-inset-top)',
    ]) {
      expect(ensurePx(v), v).toBe(v)
    }
  })

  it('首尾空白被清理', () => {
    expect(ensurePx(' 16 ')).toBe('16px')
    expect(ensurePx(' min(720px, 100vw) ')).toBe('min(720px, 100vw)')
  })
})
