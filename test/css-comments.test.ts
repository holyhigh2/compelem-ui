import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * compelem 的 css`` 模板按 CSS 解析，`//` 不是合法注释：
 * 一行 `//` 会把紧随其后的声明/规则整段吞掉（FormItem 曾因此丢失
 * :host 的 margin-bottom 与整个 inline 布局规则，运行时 margin 恒 0）。
 * 注释必须写成 /* *\/ 形式。
 */
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(n => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : (p.endsWith('.ts') ? [p] : [])
  })

describe('css`` 模板注释合法性', () => {
  it('src 下所有 css`` 模板内不出现 // 行注释', () => {
    const offenders: string[] = []
    for (const file of walk(join(process.cwd(), 'src'))) {
      const src = readFileSync(file, 'utf8')
      // 排除 xxscss` 之类子串误报（如注释里提到 editableStyle.scss`）
      const re = /(?<![A-Za-z])css`([\s\S]*?)`/g
      let m: RegExpExecArray | null
      while ((m = re.exec(src))) {
        if (/^\s*\/\//m.test(m[1])) offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })
})