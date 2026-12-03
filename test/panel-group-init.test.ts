import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 面板组初始化必须容忍「子面板尚未升级」。
 *
 * 模板克隆插入按树序升级，父节点先于子节点：组 mounted 时子面板可能还是裸 HTMLElement，
 * 没有 on 方法。此时若直接调 panel.on 会抛 TypeError，forEach 中断使其余面板拿不到
 * grouped/collapsible，且异常从 mounted 逃出会让 whenDefined 兜底没机会登记。
 *
 * jsdom 的升级时机与浏览器不一致，行为验证放在浏览器里；这里守住初始化契约。
 */
const root = process.cwd()
const stripComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')

const source = stripComments(
  readFileSync(join(root, 'src/components/datadisplay/panel/PanelGroup.ts'), 'utf8')
)

const setupBody = source.slice(source.indexOf('private setupPanels()'), source.indexOf('private getPanels()'))
const mountedBody = source.slice(source.indexOf('mounted(): void'), source.indexOf('//// methods'))

describe('面板组初始化', () => {
  it('订阅事件前先就地升级子面板子树', () => {
    expect(setupBody).toMatch(/customElements\.get\('ce-panel'\)/)
    expect(setupBody).toMatch(/customElements\.upgrade\(this\)/)
    expect(setupBody.indexOf('customElements.upgrade(this)')).toBeLessThan(
      setupBody.indexOf("panel.on('expand'")
    )
  })

  it('未升级的面板跳过而不标记为已配置', () => {
    expect(setupBody).toMatch(/typeof panel\.on !== 'function'\) return/)
    expect(setupBody.indexOf("typeof panel.on !== 'function'")).toBeLessThan(
      setupBody.indexOf('#configuredPanels.add(panel)')
    )
  })

  it('事件绑定完成后才记为已配置', () => {
    expect(setupBody.indexOf('#configuredPanels.add(panel)')).toBeGreaterThan(
      setupBody.indexOf("panel.on('collapse'")
    )
  })

  it('mounted 先登记升级兜底，再执行首次配置', () => {
    expect(mountedBody.indexOf('whenDefined')).toBeGreaterThan(-1)
    expect(mountedBody.indexOf('whenDefined')).toBeLessThan(mountedBody.indexOf('this.setupPanels()'))
  })
})
