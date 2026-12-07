import { compelemCompiler } from '@compelem/compiler/vite'
import { createRequire } from 'node:module'
import { fileURLToPath, URL } from 'node:url'
import { compelemCss } from 'vite-plugin-compelem-css'
import { stripHtmlComments } from 'vite-plugin-compelem-strip-comments'
import { defineConfig, type Plugin } from 'vitest/config'

// TypeScript 7 的 typescript 包不再提供 JS Compiler API（transpileModule 等），
// 官方给的过渡方案是同时装 @typescript/typescript6 供工具链调用。
// 这里优先用能提供 JS API 的那一份，TS 5 时代仍然直接命中 typescript。
function loadTsApi(): typeof import('typescript') {
  const require = createRequire(import.meta.url)
  for (const id of ['typescript', '@typescript/typescript6']) {
    try {
      const mod = require(id)
      if (typeof mod.transpileModule === 'function') return mod
    } catch {
      // 未安装则尝试下一个
    }
  }
  throw new Error('[compelem-ui] 找不到提供 JS Compiler API 的 TypeScript')
}
const ts = loadTsApi()

// Vite 8 改用 Oxc 转译 TS，而 Oxc 只对 tsconfig `include` 覆盖到的文件按
// `experimentalDecorators` 降级装饰器（见 tsconfig.json，只含 src）。
// 测试文件不在 include 内，装饰器会被原样保留、直接抛出 SyntaxError。
// 这里先用 TS 的 transpileModule 把测试文件降级成普通 ESM，再交给 Oxc。
const legacyDecoratorsInTests: Plugin = {
  name: 'compelem-ui:legacy-decorators-in-tests',
  enforce: 'post',
  transform(code, id) {
    if (!id.endsWith('.ts') || !id.includes('/test/')) return null
    if (!/^\s*@[A-Za-z_$]/m.test(code)) return null
    const out = ts.transpileModule(code, {
      fileName: id,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        experimentalDecorators: true,
        useDefineForClassFields: false
      }
    })
    return { code: out.outputText, map: out.sourceMapText ?? null }
  }
}

// 单元测试配置：
// `npm run test`          单次运行全部用例
// `npm run test:coverage` 单次运行并生成覆盖率报告
//
// 与 dev 管线保持一致：stripHtmlComments 剥离模板内 HTML 注释（避免破坏
// compelem 模板解析）、compelemCss 处理 `.scss?tmpl` 导入。
// DOM 环境必须用 jsdom：compelem 模板编译依赖形如 "⟬Ċ⟭0" 的非 ASCII 占位符属性，
// happy-dom 的解析器会从属性名中丢弃这些字符导致插值错位。
export default defineConfig({
  resolve: {
    // 组件统一是手写 .ts，无扩展名导入按此顺序解析。
    extensions: ['.ts', '.tsx', '.mjs', '.js', '.json'],
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@test': fileURLToPath(new URL('./test', import.meta.url))
    }
  },
  // 与库构建一致：Vite 8 只剩 modern Sass API，无需再显式声明。
  // 测试同样需要模板预编译：compelem 组件的 render 模板依赖 __ce_static__ 注入，
  // 少了 compiler 插件，元素会正常 upgrade 但渲染结果为空。
  plugins: [legacyDecoratorsInTests, compelemCompiler(), compelemCss(), stripHtmlComments()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    setupFiles: ['./test/setup.ts'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/components/**'],
      reporter: ['text', 'html', 'lcov'],
      // 覆盖率棘轮：只允许向上调，不允许向下。阈值取实测值低一档，
      // 作用是「新增未覆盖代码不会把整体拉下去」，不是给全库设达标线。
      // 组件总数 100+，按目录单独补测试后再逐项抬这条线。
      //
      // 2026-12-04 升级到 vitest 5 / @vitest/coverage-v8 5 后重新定基：
      // 同一批用例实测 stmts 35.42% / branch 27% / funcs 39.13% / lines 36.58%。
      // 四项里只有 branch 大幅下降（旧版 67.89%），其余三项均上升，
      // 属新 provider 的 AST 分支映射口径变化，不是覆盖倒退。
      thresholds: {
        statements: 35,
        lines: 36,
        branches: 26,
        functions: 39
      }
    }
  }
})
