import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(process.cwd(), 'src/css/root.scss'), 'utf8')
const darkAt = source.indexOf('[data-theme="dark"]')
const light = source.slice(0, darkAt)
const dark = source.slice(darkAt)

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: number[], b: number[]) => {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const resolveRgb = (text: string, token: string): number[] => {
  const value = text.match(new RegExp(`--ce-color-${token}-rgb:\\s*([^;\\n]+)`))?.[1].trim()
    ?? text.match(new RegExp(`"${token}":\\s*([\\d ]+)`))?.[1].trim()
  if (!value) throw new Error(`未找到 token: ${token}`)
  const alias = value.match(/var\(--ce-color-([\w-]+)-rgb\)/)?.[1]
  return alias ? resolveRgb(text, alias) : value.split(/\s+/).map(Number)
}

describe('文本 token 对比度', () => {
  it('浅色主题的辅助文字与占位符在白底达到 WCAG AA 4.5:1', () => {
    for (const token of ['text-desc', 'placeholder']) {
      expect(contrast(resolveRgb(light, token), [255, 255, 255])).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('暗色主题的辅助文字与占位符在 gray-900 底达到 WCAG AA 4.5:1', () => {
    for (const token of ['text-desc', 'placeholder']) {
      expect(contrast(resolveRgb(dark, token), [17, 24, 39])).toBeGreaterThanOrEqual(4.5)
    }
  })
})
