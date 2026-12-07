/**
 * 按需引入辅助入口（可选）。
 *
 * `@tag` 装饰器在模块求值时就执行 `customElements.define`，每个组件模块因此都是
 * 副作用模块：barrel（`import { Button } from 'compelem-ui'`）对整个包全量注册，
 * 打包器无法摇掉。本包只承诺 per-component 子路径入口，不承诺 barrel 摇树。
 *
 * 本模块把 HTML 入口中出现的 `ce-*` 标签翻译成对应的子路径副作用 import 并注入页面，
 * 宿主无需逐个手写 import。
 *
 * 用法（Vite）：
 *   // vite.config.ts
 *   import { compelemUi } from 'compelem-ui/resolver'
 *   export default defineConfig({ plugins: [compelemUi()] })
 *
 * 限制（有意为之）：只处理 HTML 入口（transformIndexHtml）。Vue/Svelte/JSX 的模板
 * 由各自编译器处理，请在各入口显式 `import 'compelem-ui/ce-button'`，或用
 * `import 'compelem-ui/register'` 一次性全量注册。
 */

const DEFAULT_PACKAGE = 'compelem-ui'
const DEFAULT_PREFIX = 'ce-'

/** 与 gen.mjs 的 @tag 规则保持一致：ce-<小写字母/数字/连字符> */
const tagPattern = (prefix: string) =>
  new RegExp(`<\\s*(${prefix}[a-z0-9]+(?:-[a-z0-9]+)*)`, 'g')

export interface ResolverOptions {
  /** 包名，默认 compelem-ui（fork 或私有镜像时改这里） */
  packageName?: string
  /** 标签前缀，默认 ce- */
  prefix?: string
}

/**
 * 把标签名翻译成子路径导入说明符。非 ce-* 前缀返回 undefined。
 * 只做字符串映射，不校验组件是否存在（构建器会在解析失败时报错）。
 */
export function resolveTag(tag: string, options: ResolverOptions = {}): string | undefined {
  const prefix = options.prefix ?? DEFAULT_PREFIX
  const pkg = options.packageName ?? DEFAULT_PACKAGE
  const name = tag.trim().toLowerCase()
  if (!name.startsWith(prefix) || name.length === prefix.length) return undefined
  if (!/^[a-z0-9-]+$/.test(name)) return undefined
  return `${pkg}/${name}`
}

/** 扫描一段 HTML，按出现顺序去重返回其中用到的 ce-* 标签 */
export function collectTags(html: string, options: ResolverOptions = {}): string[] {
  const prefix = options.prefix ?? DEFAULT_PREFIX
  const tags = new Set<string>()
  for (const match of html.matchAll(tagPattern(prefix))) {
    tags.add(match[1])
  }
  return [...tags]
}

/** 生成注入用的内联 module 脚本；无匹配标签时返回空串 */
export function createImportScript(html: string, options: ResolverOptions = {}): string {
  const imports = collectTags(html, options)
    .map(tag => resolveTag(tag, options))
    .filter((specifier): specifier is string => !!specifier)
    .map(specifier => `import '${specifier}'`)
  if (!imports.length) return ''
  return `<script type="module">\n${imports.join('\n')}\n</script>`
}

export interface CompelemUiPlugin {
  name: string
  enforce: 'pre'
  transformIndexHtml(html: string): string
}

/**
 * Vite 插件：扫描 index.html 里用到的 ce-* 标签，注入对应的自注册 import。
 * 只注入，不改变任何既有 import；重复注入由标签去重保证幂等。
 */
export function compelemUi(options: ResolverOptions = {}): CompelemUiPlugin {
  return {
    name: 'compelem-ui:auto-import',
    enforce: 'pre',
    transformIndexHtml(html: string) {
      const script = createImportScript(html, options)
      if (!script) return html
      // 放在 </body> 前：自定义元素注册与页面脚本同属 module，执行顺序不影响解析
      const index = html.lastIndexOf('</body>')
      if (index === -1) return html + script
      return html.slice(0, index) + script + '\n' + html.slice(index)
    }
  }
}
