import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 面板首帧不得播放展开/收起过渡。
 *
 * `collapsible` 与 `expanded` 由 PanelGroup 在 mounted 阶段才补写/同步（子面板在
 * 模板克隆时可能尚未升级，只能等到 mounted）。这使面板首帧按「不可折叠 +
 * defaultExpanded(true)」渲染，紧接着被加上 `.ce-panel-collapsible` 与折叠类，
 * `grid-template-rows: 1fr → 0fr` 就走过渡 —— 表现为加载页面或切换路由时整屏面板
 * 「自己收缩一次」。这不是用户动作，必须瞬时到位。
 *
 * 修复方式是首帧挂 `[booting]`、两帧后移除，样式表在该属性下关掉全部过渡。
 * jsdom 的 rAF 与升级时序和浏览器不一致，行为验证放在浏览器里；这里守住契约。
 */
const root = process.cwd()
const read = (p: string) => readFileSync(join(root, p), 'utf8')

const panelTs = read('src/components/datadisplay/panel/Panel.ts')
const panelScss = read('src/components/datadisplay/panel/style.scss')
const groupTs = read('src/components/datadisplay/panel/PanelGroup.ts')
const groupScss = read('src/components/datadisplay/panel/panelgroup.scss')

describe('面板首帧不播过渡', () => {
  it('Panel 在 connectedCallback 里挂 booting，两帧后移除', () => {
    const start = panelTs.indexOf('connectedCallback()')
    expect(start).toBeGreaterThan(-1)
    const body = panelTs.slice(start, panelTs.indexOf('render(): Template', start))
    expect(body).toMatch(/super\.connectedCallback\(\)/)
    expect(body.indexOf("setAttribute('booting'")).toBeGreaterThan(
      body.indexOf('super.connectedCallback()')
    )
    // 双 rAF：首帧绘制完成后才放开，单帧会让首帧的落值仍走过渡
    expect(body).toMatch(/requestAnimationFrame\(\(\) =>\s*requestAnimationFrame\(\(\) =>\s*this\.removeAttribute\('booting'\)\)\)/)
    // 无 rAF 环境（jsdom 未开 pretendToBeVisual）直接清理，避免属性永久残留
    expect(body).toMatch(/typeof requestAnimationFrame === 'function'/)
    expect(body).toMatch(/else\s*\{\s*this\.removeAttribute\('booting'\)/)
  })

  it('Panel 样式表在 [booting] 下关掉宿主与 shadow 内全部过渡', () => {
    // 成员宿主的 margin / border-radius / box-shadow 过渡由组样式表写在宿主上，
    // 特异性高于 :host()，因此必须 !important
    expect(panelScss).toMatch(/:host\(\[booting\]\)[\s\S]{0,80}transition: none !important/)
    expect(panelScss).toMatch(/:host\(\[booting\]\)\s*\*\s*\{[\s\S]{0,80}transition: none !important/)
  })

  it('PanelGroup 同样在首帧挂 booting', () => {
    const start = groupTs.indexOf('connectedCallback()')
    expect(start).toBeGreaterThan(-1)
    const body = groupTs.slice(start, groupTs.indexOf('mounted(): void', start))
    expect(body.indexOf("setAttribute('booting'")).toBeGreaterThan(
      body.indexOf('super.connectedCallback()')
    )
    expect(body).toMatch(/removeAttribute\('booting'\)/)
  })

  it('组样式表在 [booting] 下同时关掉自身与成员宿主的过渡', () => {
    expect(groupScss).toMatch(/&\[booting\],\s*&\[booting\] > ce-panel\s*\{[\s\S]{0,60}transition: none !important/)
  })
})
