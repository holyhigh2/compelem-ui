import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-progress-circular'
import '../.generated/entries/ce-progress-linear'
import { normalizeSegments } from '../src/components/feedback/progress/segments'

const flush = async (times = 5) => {
  for (let i = 0; i < times; i++) await new Promise(r => setTimeout(r, 30))
}

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host
}

const STORAGE = [
  { value: 46, color: 'success', label: '应用' },
  { value: 22, color: 'info', label: '照片' },
  { value: 12, color: 'warning', label: '系统' },
]

describe('normalizeSegments 归一化', () => {
  it('缺省 total 时按合计铺满 100%', () => {
    const slices = normalizeSegments(STORAGE)
    expect(slices).toHaveLength(3)
    expect(slices[0].start).toBe(0)
    expect(slices[2].end).toBeCloseTo(100, 6)
    expect(slices[0].percent).toBeCloseTo((46 / 80) * 100, 6)
  })

  it('显式 total 作为分母，余量留空轨道', () => {
    const slices = normalizeSegments(STORAGE, 128)
    expect(slices[2].end).toBeCloseTo((80 / 128) * 100, 6)
    expect(slices[2].end).toBeLessThan(100)
  })

  it('合计超出总量时整体压缩，末端仍落在 100%', () => {
    const slices = normalizeSegments(
      [
        { value: 120, color: 'success' },
        { value: 80, color: 'info' },
      ],
      100
    )
    expect(slices[0].percent).toBeCloseTo(60, 6)
    expect(slices[1].percent).toBeCloseTo(40, 6)
    expect(slices[1].end).toBeCloseTo(100, 6)
  })

  it('忽略非数字、0 与负值，全无效时返回空数组', () => {
    expect(normalizeSegments([{ value: 0 }, { value: -3 }, { value: NaN as number }])).toEqual([])
    expect(normalizeSegments(undefined)).toEqual([])
    const slices = normalizeSegments([{ value: 10 }, { value: 0 }, { value: 30 }])
    expect(slices).toHaveLength(2)
  })

  it('语义色解析为跟随主题的 CSS 变量，缺省继承 currentColor', () => {
    const slices = normalizeSegments([{ value: 1, color: 'success' }, { value: 1 }])
    expect(slices[0].color).toBe('var(--ce-color-success)')
    expect(slices[1].color).toBe('currentColor')
  })
})

describe('ce-progress-linear 分段渲染', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('按段渲染色块，每段都是独立圆角，末段不留缝隙', async () => {
    const host = mount('<ce-progress-linear height="8"></ce-progress-linear>')
    const el = host.querySelector('ce-progress-linear') as any
    el.segments = STORAGE
    await flush()

    const root = el.shadowRoot as ShadowRoot
    const segs = [...root.querySelectorAll('.ce-progress-thumb.is-segment')] as HTMLElement[]
    expect(segs).toHaveLength(3)
    // 46/80 = 57.5%，起点 0
    expect(segs[0].style.width).toBe('calc(57.5% - var(--progress-segment-gap))')
    expect(segs[0].style.insetInlineStart).toBe('0%')
    expect(segs[1].style.insetInlineStart).toBe('57.5%')
    // 与环形一致：每段四角全圆，段间缝隙靠收窄宽度让出，不会被 content-box 裁成直角
    expect(segs[0].style.borderRadius).toBe('var(--ce-round-pill)')
    expect(segs[1].style.borderRadius).toBe('var(--ce-round-pill)')
    expect(segs[2].style.borderRadius).toBe('var(--ce-round-pill)')
    // 末段不收缩，正好落在总占比处
    expect(segs[2].style.width).toBe('15%')
    expect(segs[0].style.backgroundClip).toBe('')
    // 无障碍：一次读完构成
    expect(root.querySelector('.ce-progress-bar')!.getAttribute('role')).toBe('img')
    expect(root.querySelector('.ce-progress-bar')!.getAttribute('aria-label')).toContain('应用 57.5%')
  })

  it('rounded=false 时分段回到直角', async () => {
    const host = mount('<ce-progress-linear height="8"></ce-progress-linear>')
    const el = host.querySelector('ce-progress-linear') as any
    el.rounded = false
    el.segments = STORAGE
    await flush()
    const root = el.shadowRoot as ShadowRoot
    const segs = [...root.querySelectorAll('.ce-progress-thumb.is-segment')] as HTMLElement[]
    expect(segs[0].style.borderRadius).toBe('')
  })

  it('未设置 segments 时保持单值渲染', async () => {
    const host = mount('<ce-progress-linear value="42"></ce-progress-linear>')
    await flush()
    const root = (host.querySelector('ce-progress-linear') as any).shadowRoot as ShadowRoot
    expect(root.querySelectorAll('.ce-progress-thumb.is-segment')).toHaveLength(0)
    expect((root.querySelector('.ce-progress-thumb') as HTMLElement).style.width).toBe('42%')
  })

  it('indeterminate 与 segments 互斥，优先走 loading 动画', async () => {
    const host = mount('<ce-progress-linear indeterminate active></ce-progress-linear>')
    const el = host.querySelector('ce-progress-linear') as any
    el.segments = STORAGE
    await flush()
    const root = el.shadowRoot as ShadowRoot
    expect(root.querySelectorAll('.is-segment')).toHaveLength(0)
    expect(root.querySelectorAll('.ce-progress-thumb')).toHaveLength(1)
  })
})

describe('ce-progress-circular 分段渲染', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('按弧段渲染多个 circle，弧长之和接近整圆', async () => {
    const host = mount('<ce-progress-circular r="20" width="4"></ce-progress-circular>')
    const el = host.querySelector('ce-progress-circular') as any
    el.segments = STORAGE
    await flush()

    const root = el.shadowRoot as ShadowRoot
    const circles = [...root.querySelectorAll('circle.is-segment')] as SVGCircleElement[]
    expect(circles).toHaveLength(3)
    // 动态生成的分段必须落在 SVG 命名空间里，否则浏览器只当普通 HTML 元素、不绘制
    expect(circles[0].namespaceURI).toBe('http://www.w3.org/2000/svg')

    const perimeter = 2 * Math.PI * 20
    const arcs = circles.map(c => parseFloat(c.getAttribute('stroke-dasharray')!.split(' ')[0]))
    // 圆角线帽补偿与缝隙会让总弧长略小于整圆，但不该塌缩
    expect(arcs.reduce((a, b) => a + b, 0)).toBeGreaterThan(perimeter * 0.8)
    expect(arcs.every(len => len > 0)).toBe(true)
    // 第二段起点应等于首段占比对应的弧长
    const offset = parseFloat(circles[1].getAttribute('stroke-dashoffset')!)
    expect(offset).toBeLessThan(0)
    // 颜色走内联 stroke（类里的 stroke: currentColor 会盖掉表现属性）
    expect(circles[0].style.stroke).toBe('var(--ce-color-success)')
    expect(root.querySelector('svg')!.getAttribute('aria-label')).toContain('照片')
  })

  it('极小段保底可见，不做成 0 弧长', async () => {
    const host = mount('<ce-progress-circular r="16" width="5"></ce-progress-circular>')
    const el = host.querySelector('ce-progress-circular') as any
    el.segments = [{ value: 999, color: 'success' }, { value: 1, color: 'info' }]
    await flush()
    const root = el.shadowRoot as ShadowRoot
    const circles = [...root.querySelectorAll('circle.is-segment')] as SVGCircleElement[]
    const tiny = parseFloat(circles[1].getAttribute('stroke-dasharray')!.split(' ')[0])
    expect(tiny).toBeGreaterThanOrEqual(1)
  })

  it('未设置 segments 时保持单值渲染', async () => {
    const host = mount('<ce-progress-circular value="30"></ce-progress-circular>')
    await flush()
    const root = (host.querySelector('ce-progress-circular') as any).shadowRoot as ShadowRoot
    expect(root.querySelectorAll('circle.is-segment')).toHaveLength(0)
    expect(root.querySelectorAll('circle.ce-progress-thumb')).toHaveLength(1)
  })
})

describe('ce-progress-circular 开口角度', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('半圆视口收缩到弧的外接盒，中心插槽落在弧的视觉中心', async () => {
    const host = mount('<ce-progress-circular r="20" width="4" start-angle="270" sweep-angle="180"></ce-progress-circular>')
    const el = host.querySelector('ce-progress-circular') as any
    await flush()
    const root = el.shadowRoot as ShadowRoot
    const svg = root.querySelector('svg') as SVGSVGElement
    // 上半圆：宽 2r+pad*2=46，高 r+pad*2=26，pad = width/2 + 1
    expect(svg.getAttribute('viewBox')).toBe('-23 -23 46 26')
    expect(svg.style.width).toBe('46px')
    expect(svg.style.height).toBe('26px')
    // 圆心固定在用户坐标原点，负平移交给 viewBox；若在这里再叠一次就会整体偏移
    const circle = root.querySelector('circle.ce-progress-thumb') as SVGCircleElement
    expect(circle.getAttribute('cx')).toBe('0')
    expect(circle.getAttribute('cy')).toBe('0')
    // 静态节点才是真正的 SVG 元素：动态创建的分支会落进 HTML 命名空间，既不绘制也不认 dash
    expect(circle.namespaceURI).toBe('http://www.w3.org/2000/svg')
  })

  it('单值半圆按可用弧长换算，50% 落在半圆弧的一半', async () => {
    const host = mount('<ce-progress-circular r="20" width="4" start-angle="270" sweep-angle="180" value="50"></ce-progress-circular>')
    const el = host.querySelector('ce-progress-circular') as any
    await flush()
    const root = el.shadowRoot as ShadowRoot
    const circle = root.querySelector('circle.ce-progress-thumb') as SVGCircleElement
    const perimeter = 2 * Math.PI * 20
    const avail = perimeter / 2 - 4 // 两端各让出线帽半径 2
    expect(parseFloat(circle.getAttribute('stroke-dasharray')!)).toBeCloseTo(avail / 2, 1)
    // 起点内缩一个线帽半径，圆角才不会越过开口
    expect(parseFloat(circle.getAttribute('stroke-dashoffset')!)).toBe(-2)
    expect(circle.getAttribute('style')).toContain('stroke-linecap: round')
  })

  it('分段半圆：开口两端只让线帽、段间仍留缝隙，总弧长不超过半圆', async () => {
    const host = mount('<ce-progress-circular r="20" width="4" start-angle="270" sweep-angle="180"></ce-progress-circular>')
    const el = host.querySelector('ce-progress-circular') as any
    el.segments = STORAGE
    await flush()
    const root = el.shadowRoot as ShadowRoot
    const circles = [...root.querySelectorAll('circle.is-segment')] as SVGCircleElement[]
    expect(circles).toHaveLength(3)
    // 每段都带开口起始角对应的旋转，否则半圆会从 12 点开始
    circles.forEach(c => expect(c.getAttribute('transform')).toBe('rotate(180 0 0)'))

    const perimeter = 2 * Math.PI * 20
    const arcs = circles.map(c => parseFloat(c.getAttribute('stroke-dasharray')!.split(' ')[0]))
    expect(arcs.reduce((a, b) => a + b, 0)).toBeLessThan(perimeter / 2)
    // 首段起点只让出线帽（2px），不再额外扣半个缝隙
    expect(parseFloat(circles[0].getAttribute('stroke-dashoffset')!)).toBe(-2)
    // 第二段起点 = 首段占比的一半弧长 + 线帽 + 半缝
    const expected = (46 / 80) * (perimeter / 2) + 2 + 1
    expect(parseFloat(circles[1].getAttribute('stroke-dashoffset')!)).toBeCloseTo(-expected, 1)
  })

  it('整圆不受影响：视口仍是正方形、旋转仍是 -90', async () => {
    const host = mount('<ce-progress-circular r="20" width="4"></ce-progress-circular>')
    await flush()
    const root = (host.querySelector('ce-progress-circular') as any).shadowRoot as ShadowRoot
    const svg = root.querySelector('svg') as SVGSVGElement
    expect(svg.getAttribute('viewBox')).toBe('0 0 46 46')
    const circle = root.querySelector('circle.ce-progress-thumb') as SVGCircleElement
    expect(circle.getAttribute('transform')).toBe('rotate(-90 23 23)')
    // 整圆不给轨道挂 dasharray，行为和改造前一致
    const track = root.querySelector('circle.ce-progress-track') as SVGCircleElement
    expect(track.style.strokeDasharray).toBe('')
    expect(circle.style.display).toBe('')
  })

  it('分段时单值弧只是隐藏，不参与绘制', async () => {
    const host = mount('<ce-progress-circular r="20" width="4"></ce-progress-circular>')
    const el = host.querySelector('ce-progress-circular') as any
    el.segments = STORAGE
    await flush()
    const root = el.shadowRoot as ShadowRoot
    const thumb = root.querySelector('circle.ce-progress-thumb:not(.is-segment)') as SVGCircleElement
    expect(thumb.style.display).toBe('none')
  })
})
