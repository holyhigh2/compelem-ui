import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import '../.generated/entries/ce-calendar'
import '../.generated/entries/ce-button'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-segmented'
import '../.generated/entries/ce-tag'

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 30))
}

afterEach(() => { document.body.innerHTML = '' })

describe('UI 审计修复 - 日历事件条', () => {
  it('淡底模式保留 color 作为字色、background 作为底色', async () => {
    const el = document.createElement('ce-calendar') as any
    el.setAttribute('month', '2026-11')
    el.events = [{ id: 1, startDate: '2026-11-12', label: '联调', color: '#2563eb', background: '#eff6ff' }]
    document.body.append(el)
    await flush()

    const event = el.shadowRoot.querySelector('.ce-calendar-event') as HTMLElement
    expect(event.style.getPropertyValue('--ce-calendar-event-color')).toBe('#2563eb')
    expect(event.style.getPropertyValue('--ce-calendar-event-bg')).toBe('#eff6ff')
  })

  it('实心模式把 color 作为底色、onColor 作为字色，不再注入淡底', async () => {
    const el = document.createElement('ce-calendar') as any
    el.setAttribute('month', '2026-11')
    el.events = [{ id: 1, startDate: '2026-11-12', label: '联调', color: '#047857', solid: true, onColor: '#fff' }]
    document.body.append(el)
    await flush()

    const event = el.shadowRoot.querySelector('.ce-calendar-event') as HTMLElement
    expect(event.style.getPropertyValue('--ce-calendar-event-color')).toBe('#fff')
    expect(event.style.getPropertyValue('--ce-calendar-event-bg')).toBe('#047857')
  })

  it('实心模式缺省 onColor 时回落到主题 on-primary', async () => {
    const el = document.createElement('ce-calendar') as any
    el.setAttribute('month', '2026-11')
    el.events = [{ id: 1, startDate: '2026-11-12', label: '联调', color: '#2563eb', solid: true }]
    document.body.append(el)
    await flush()

    const event = el.shadowRoot.querySelector('.ce-calendar-event') as HTMLElement
    expect(event.style.getPropertyValue('--ce-calendar-event-color')).toBe('var(--ce-color-on-primary)')
  })
})

describe('UI 审计修复 - Tag', () => {
  it('md 档左右内边距提升到 .75em，圆点尺寸走 token', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/components/datadisplay/tag/style.scss'), 'utf8')
    expect(css).toMatch(/--ce-tag-px:\s*\.75em/)
    expect(css).toMatch(/--ce-tag-dot-size:\s*6px/)
    expect(css).toMatch(/width:\s*var\(--ce-tag-dot-size\)/)
  })

  it('关闭图标具备完整可访问语义', async () => {
    const el = document.createElement('ce-tag') as any
    el.setAttribute('closable', '')
    document.body.append(el)
    await flush()

    const close = el.renderRoot.querySelector('.ce-tag-close') as HTMLElement
    expect(close.getAttribute('role')).toBe('button')
    expect(close.getAttribute('aria-label')).toBe('关闭标签')
    expect(close.getAttribute('tabindex')).toBe('0')
  })

  it('不可关闭时不渲染关闭图标', async () => {
    const el = document.createElement('ce-tag') as any
    document.body.append(el)
    await flush()

    expect(el.renderRoot.querySelector('.ce-tag-close')).toBeNull()
  })
})

describe('UI 审计修复 - Tag 档位语义', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/components/datadisplay/tag/style.scss'), 'utf8')

  it('size 映射到字号档位，不再只改盒模型', () => {
    expect(css).toMatch(/:host\(\[size="md"\]\)\s*\{[^}]*--ce-tag-fs:\s*var\(--ce-font-md\)/)
    expect(css).toMatch(/:host\(\[size="xl"\]\)\s*\{[^}]*--ce-tag-fs:\s*var\(--ce-font-xl\)/)
  })

  it('高度只有一套 1.7em 比例，五档不再各写一个高度', () => {
    const heights = css.match(/--ce-tag-h\s*:/g) ?? []
    expect(heights).toHaveLength(1)
    expect(css).toMatch(/--ce-tag-h:\s*1\.7em/)
  })

  it('内容行高固定 1.25，避免继承 1.5 被宿主裁切', () => {
    expect(css).toMatch(/\.ce-tag-content\s*\{[^}]*line-height:\s*var\(--ce-lineh-sm/)
  })

  it('默认档是 md（正文 16px），紧凑标签显式写 sm', () => {
    const ts = readFileSync(resolve(process.cwd(), 'src/components/datadisplay/tag/Tag.ts'), 'utf8')
    expect(ts).toMatch(/size\s*=\s*AppearanceSize\.MD/)
    expect(css).toMatch(/:host\s*\{[^}]*--ce-tag-fs:\s*var\(--ce-font-md\)/)
  })
})

describe('UI 审计修复 - Segmented 高度下限', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/components/form/segmented/style.scss'), 'utf8')

  it('水平态高度取 control-height 与内容下限的较大值', () => {
    expect(css).toMatch(/height:\s*var\(--ce-segmented-height,\s*max\(var\(--ce-control-height\),\s*calc\(1\.7em \+ 2 \* var\(--ce-segmented-inset\)\)\)\)/)
  })

  it('内缩走 token，不写死 padding', () => {
    expect(css).toMatch(/--ce-segmented-inset:\s*3px/)
    expect(css).toMatch(/padding:\s*var\(--ce-segmented-inset\)/)
  })
})

describe('UI 审计修复 - Segmented 滑块对齐', () => {
  it('不等宽选项下不用等分百分比，滑块按实测 px 写入样式', async () => {
    const el = document.createElement('ce-segmented') as any
    el.options = [
      { value: 'none', label: '无' },
      { value: 'icon', label: '图标' },
      { value: 'dot', label: '圆点' },
    ]
    el.value = 'icon'
    document.body.append(el)
    await flush()

    const thumb = el.shadowRoot.querySelector('.ce-segmented-thumb') as HTMLElement
    expect(thumb).not.toBeNull()
    // 百分比公式在 fit-content 不等宽时会把滑块放到"理论等分格"，表现为激活块文字左右留白不一致
    expect(thumb.style.left.endsWith('%')).toBe(false)
    expect(thumb.style.width.endsWith('%')).toBe(false)
    expect(thumb.style.opacity).toBe('1')
  })

  it('无选中项时滑块隐藏', async () => {
    const el = document.createElement('ce-segmented') as any
    el.options = [{ value: 'a', label: '甲' }, { value: 'b', label: '乙' }]
    el.value = ''
    document.body.append(el)
    await flush()

    const thumb = el.shadowRoot.querySelector('.ce-segmented-thumb') as HTMLElement
    expect(thumb.style.opacity).toBe('0')
  })

  it('按选中项的实际几何定位（不等宽时不再是理论等分格）', async () => {
    // jsdom 没有布局：按「每项 30px + 每字 10px」模拟「无 / 图标 / 圆点」的不等宽
    const width = (el: HTMLElement) => 30 + (el.textContent?.trim().length ?? 0) * 10
    const wDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')
    const lDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetLeft')
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) { return this.classList?.contains('ce-segmented-item') ? width(this) : 0 },
    })
    Object.defineProperty(HTMLElement.prototype, 'offsetLeft', {
      configurable: true,
      get(this: HTMLElement) {
        if (!this.classList?.contains('ce-segmented-item')) return 0
        let left = 0
        for (const sibling of Array.from(this.parentElement?.children ?? [])) {
          if (sibling === this) break
          if (sibling.classList?.contains('ce-segmented-item')) left += width(sibling as HTMLElement)
        }
        return left
      },
    })
    try {
      const el = document.createElement('ce-segmented') as any
      el.options = [
        { value: 'none', label: '无' },
        { value: 'icon', label: '图标' },
        { value: 'dot', label: '圆点' },
      ]
      el.value = 'icon'
      document.body.append(el)
      await flush()

      const thumb = el.shadowRoot.querySelector('.ce-segmented-thumb') as HTMLElement
      // 「无」宽 40px，故「图标」从 40px 开始、宽 50px；等分公式会给出 33.33%/33.33%。
      expect(thumb.style.left).toBe('40px')
      expect(thumb.style.width).toBe('50px')
    } finally {
      if (wDesc) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', wDesc)
      if (lDesc) Object.defineProperty(HTMLElement.prototype, 'offsetLeft', lDesc)
    }
  })
})

describe('UI 审计修复 - 输入框内边距 token', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/components/form/input/input.scss'), 'utf8')

  it('各档左右内边距走 --ce-input-px，使用方可覆盖', () => {
    const hits = css.match(/padding-inline:\s*var\(--ce-input-px/g) ?? []
    expect(hits.length).toBe(5)
  })

  it('md 档默认值放开到 .625em，不再贴边', () => {
    expect(css).toMatch(/:host\(ce-input\[size="md"\]\)\s*\{[^}]*padding-inline:\s*var\(--ce-input-px,\s*\.625em\)/)
  })
})

describe('UI 审计修复 - 按钮不被压缩裁字', () => {
  it('宿主用 fit-content 兜住文字宽度，圆形按钮不参与', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/components/button/btn.scss'), 'utf8')
    expect(css).toMatch(/min-inline-size:\s*fit-content/)
    expect(css).toMatch(/:host\(\[circle\]\)\s*\{[^}]*min-inline-size:\s*0/)
  })
})

describe('UI 审计修复 - 跨组件留白', () => {
  const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8')

  it('highlight level=1 行高不小于字号，避免多行压叠', () => {
    const css = read('src/components/text/highlight/style.scss')
    const block = css.match(/&1\s*\{[^}]*\}/)?.[0] ?? ''
    expect(block).toMatch(/font-size:\s*calc\(var\(--ce-font-base\) \* 3\)/)
    expect(block).toMatch(/line-height:\s*3\.5rem/)
    expect(block).not.toMatch(/line-height:\s*1rem/)
  })

  it('stat 环比标签回归 ce-tag 标准密度，不再用 1.5em 压低', () => {
    const css = read('src/components/datadisplay/stat/style.scss')
    const block = css.match(/ce-tag\s*\{[^}]*\}/)?.[0] ?? ''
    expect(block).not.toMatch(/height:\s*1\.5em/)
    expect(read('src/components/datadisplay/stat/Stat.ts')).not.toContain('--ce-tag-h:1.5em')
  })

  it('tooltip 纵向内距不小于 3px', () => {
    const css = read('src/components/overlays/tooltip/style.scss')
    const block = css.match(/\.ce-tooltip\s*\{[^}]*\}/)?.[0] ?? ''
    const m = block.match(/padding:\s*([^;]+);/)
    const raw = m?.[1] ?? ''
    // 内距可能写字面量，也可能走 --ce-space-* 令牌，两者都按实际像素判定。
    const spacePx: Record<string, number> = {
      '--ce-space-0-5': 2,
      '--ce-space-1': 4,
      '--ce-space-1-5': 6,
      '--ce-space-2': 8,
      '--ce-space-2-5': 10,
      '--ce-space-3': 12,
    }
    const literal = Number(raw.match(/(\d+)px/)?.[1] ?? 0)
    const tokenKey = Object.keys(spacePx).find((k) => raw.includes(k))
    expect(Math.max(literal, tokenKey ? spacePx[tokenKey] : 0)).toBeGreaterThanOrEqual(3)
  })

  it('表格用户芯片高度容得下头像，不再压裁', () => {
    const ts = read('src/components/datadisplay/table/ColumnConfigPane.ts')
    expect(ts).not.toContain('height: 1.6em')
    // 1.4rem（22.4px）已并入令牌 space-6（24px），两者都算达标，只拦回退到 1.6em
    expect(ts).toMatch(/height: (var\(--ce-space-6\)|1\.4rem)/)
  })
})

describe('日历跨日连续段', () => {
  const make = async (events: any[], props: Record<string, any> = {}) => {
    const el = document.createElement('ce-calendar') as any
    el.setAttribute('month', '2026-11')
    el.events = events
    Object.assign(el, props)
    document.body.append(el)
    await flush()
    return el
  }
  const segOf = (el: any, date: string) =>
    el.shadowRoot.querySelector(`[aria-label="${date}"] .ce-calendar-event`) as HTMLElement | null

  it('中间段左右都续接，首段只有右续接、末段只有左续接', async () => {
    const el = await make([{ id: 1, startDate: '2026-11-12', endDate: '2026-11-14', label: '联调' }])

    const first = segOf(el, '2026-11-12')!
    const middle = segOf(el, '2026-11-13')!
    const last = segOf(el, '2026-11-14')!

    expect(first.classList.contains('is-start')).toBe(true)
    expect(first.classList.contains('is-linked-right')).toBe(true)
    expect(first.classList.contains('is-linked-left')).toBe(false)

    expect(middle.classList.contains('is-linked-left')).toBe(true)
    expect(middle.classList.contains('is-linked-right')).toBe(true)

    expect(last.classList.contains('is-end')).toBe(true)
    expect(last.classList.contains('is-linked-left')).toBe(true)
    expect(last.classList.contains('is-linked-right')).toBe(false)
  })

  it('跨周时不向周边缘出血，且新一周首格重新显示标题', async () => {
    const el = await make([{ id: 1, startDate: '2026-11-06', endDate: '2026-11-10', label: '里程碑' }])

    // 11-08 是当周最后一格，不应向右续接
    expect(segOf(el, '2026-11-08')!.classList.contains('is-linked-right')).toBe(false)
    // 11-09 是新一周首格，重新显示标题
    expect(segOf(el, '2026-11-09')!.textContent?.trim()).toBe('里程碑')
    expect(segOf(el, '2026-11-10')!.textContent?.trim()).toBe('')
  })

  it('日历事件条不被按钮 fit-content 撑宽', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/components/datadisplay/calendar/style.scss'), 'utf8')
    expect(css).toMatch(/\.ce-calendar-event\s*\{[^}]*min-inline-size:\s*0/)
    expect(css).toMatch(/&\.is-linked-right\s*\{[^}]*width:\s*calc\(100% \+ var\(--ce-calendar-cell-padding\) \+ 1px\)/)
  })
})

describe('日历事件收纳', () => {
  const make = async (count: number, props: Record<string, any> = {}) => {
    const el = document.createElement('ce-calendar') as any
    el.setAttribute('month', '2026-11')
    // 让 emit 以原生事件派发，addEventListener 才能观测到
    el.setAttribute('emit-native', '')
    el.events = Array.from({ length: count }, (_, index) => ({
      id: index + 1, startDate: '2026-11-03', label: `任务${index + 1}`,
    }))
    Object.assign(el, props)
    document.body.append(el)
    await flush()
    return el
  }
  const bars = (el: any) =>
    el.shadowRoot.querySelectorAll('[aria-label="2026-11-03"] .ce-calendar-event').length
  const more = (el: any) =>
    el.shadowRoot.querySelector('[aria-label="2026-11-03"] .ce-calendar-more') as HTMLElement | null

  it('溢出时让出一行给 +N，不把事件挤进裁剪区', async () => {
    const el = await make(4)
    expect(bars(el)).toBe(2)
    expect(more(el)!.textContent?.trim()).toBe('+2')
  })

  it('点击 +N 只发 daymore，不误触发 dayclick', async () => {
    const el = await make(4)
    let daymore = 0
    let dayclick = 0
    el.addEventListener('daymore', () => { daymore++ })
    el.addEventListener('dayclick', () => { dayclick++ })

    more(el)!.click()
    await flush()

    expect(daymore).toBe(1)
    expect(dayclick).toBe(0)
  })

  it('刚好等于上限时不折叠', async () => {
    const el = await make(3)
    expect(bars(el)).toBe(3)
    expect(more(el)).toBeNull()
  })

  it('scrollable 时全部渲染且不出现 +N', async () => {
    const el = await make(5, { scrollable: true })
    expect(bars(el)).toBe(5)
    expect(more(el)).toBeNull()
    expect(el.shadowRoot.querySelector('.ce-calendar-day-content.is-scrollable')).not.toBeNull()
  })
})
