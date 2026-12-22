import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const componentsRoot = join(process.cwd(), 'src/components')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? sourceFiles(path) : entry.name.endsWith('.ts') ? [path] : []
  })
}

const sources = sourceFiles(componentsRoot).map(path => ({
  path,
  source: readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''),
}))

describe('组件内置图标', () => {
  it('内置图标不依赖字符串注册表', () => {
    const offenders = sources.filter(({ source }) => /["'`]c-svg-[^"'`]+["'`]/.test(source))
    expect(offenders.map(({ path }) => path)).toEqual([])
  })

  it('模板中的 svg 统一走属性绑定以支持图标工厂', () => {
    const offenders = sources.filter(({ source }) => /(?:^|\s)svg="\$\{/.test(source))
    expect(offenders.map(({ path }) => path)).toEqual([])
  })

  it('图标库里不保留透明满幅占位元素', () => {
    // 占位写法（<rect width="24" height="24" fill="none"/>、<path d="M0 0h24v24H0z" fill="none"/>）
    // 不渲染任何像素，只是把 svg 内容的包围盒撑满视口；图标本身已带 width/height=1em + viewBox，
    // 不需要它定尺寸，留着反而会让 bbox / 墨迹占比审计把图标的实际大小算大（Plus 曾因此 0.5625 → 满幅）。
    // 描边几何上的 fill="none" 是必需的（开放路径的填充区会被隐式闭合填黑），只针对「无描边」的那类。
    const defsDir = join(process.cwd(), 'src/icons/defs')
    const offenders = readdirSync(defsDir)
      .filter(file => file.endsWith('.ts'))
      .flatMap(file => {
        const source = readFileSync(join(defsDir, file), 'utf8')
        return [...source.matchAll(/<(rect|path)\b[^>]*fill="none"[^>]*\/>/g)]
          .map(match => `${file}: ${match[0]}`)
          .filter(tag => !tag.includes('stroke='))
      })
    expect(offenders).toEqual([])
  })
})
