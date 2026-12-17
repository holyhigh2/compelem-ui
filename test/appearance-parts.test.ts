import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APPEARANCE_LAYER } from '../src/base/Appearance'

/**
 * 样式隔离 / 状态层护栏（整库审计）：
 * 1. 内部外观层 part 会暴露给外层文档的 `::part()` 规则（外层优先级更高）。
 *    历史依赖里残留的旧版外观 CSS 使用 `::part(__underlay)` 且引用了已废弃变量，
 *    会在 hover 时把透明度回退成 1，把按钮整块刷成深色盖住文字。
 *    因此内部 part 名必须带 `ce-appearance-` 前缀，禁止回退到裸 `__underlay` / `__overlay`。
 * 2. 状态透明度变量解析不到时会回落成 opacity 初始值 1（遮罩整块盖住内容），
 *    所有状态 opacity 的 var() 必须带字面量回退。
 * 3. 不输出空 part 属性（无效 API，也容易误导外部样式选择器）。
 */
const root = process.cwd()
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
const files = walk(join(root, 'src')).filter(f => /\.(scss|ts)$/.test(f))
const sourceOf = (f: string) => readFileSync(f, 'utf8')
const styleSources = files
  .filter(f => /appearance\.scss|btn\.scss|group\.scss|ColumnFoot\.ts|tag[\\/]style\.scss|style-item\.scss|listpicker[\\/]style\.scss/.test(f))
  .map(sourceOf)
  .join('\n')

describe('外观层 part 命名', () => {
  it('APPEARANCE_LAYER 用带前缀的 part 名，避免被旧全局 ::part 规则命中', () => {
    expect(APPEARANCE_LAYER).toContain('part="ce-appearance-underlay"')
    expect(APPEARANCE_LAYER).toContain('part="ce-appearance-overlay"')
    expect(APPEARANCE_LAYER).not.toMatch(/part="__(underlay|overlay)"/)
  })

  it('组件样式统一引用新 part 名，不残留旧名', () => {
    expect(styleSources).not.toMatch(/::part\(__underlay\)|::part\(__overlay\)/)
    expect(styleSources).toContain('::part(ce-appearance-underlay)')
    expect(styleSources).toContain('::part(ce-appearance-overlay)')
  })
})

describe('整库样式隔离审计', () => {
  it('没有空 part 属性', () => {
    const all = files.map(f => ({ f, s: sourceOf(f) })).filter(({ s }) => /part=""/.test(s))
    expect(all.map(x => x.f)).toEqual([])
  })

  it('状态层透明度变量都带字面量回退，缺失时不会回退成 opacity: 1', () => {
    const bad: string[] = []
    for (const f of files) {
      const s = sourceOf(f)
      const re = /\bopacity:\s*(?:calc\()?var\((--ce-(?:opacity-(?:underlay|overlay|hover|selected)|disabled-opacity|card-subtitle-opacity))\)/g
      let m: RegExpExecArray | null
      while ((m = re.exec(s))) bad.push(`${f.replace(root, '')}: ${m[0]}`)
    }
    expect(bad).toEqual([])
  })
})
