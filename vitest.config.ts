import { compelemCompiler } from '@compelem/compiler/vite'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

// 单元测试配置：
// `npm run test`          单次运行全部用例
// `npm run test:coverage` 单次运行并生成覆盖率报告

export default defineConfig({
  resolve: {
    // 组件统一是手写 .ts，无扩展名导入按此顺序解析。
    extensions: ['.ts', '.tsx', '.mjs', '.js', '.json'],
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@test': fileURLToPath(new URL('./test', import.meta.url))
    }
  },
  plugins: [compelemCompiler()],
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
      thresholds: {
        statements: 35,
        lines: 36,
        branches: 26,
        functions: 39
      }
    }
  }
})
