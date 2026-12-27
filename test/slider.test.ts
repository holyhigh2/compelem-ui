import { describe, expect, it } from 'vitest'
import { Slider } from '../src/components/form/slider/Slider'
import { Tooltip } from '../src/components/overlays/tooltip/Tooltip'
import { flush } from './helpers'

if (!customElements.get('ce-slider')) customElements.define('ce-slider', Slider)
// Slider 的 tooltip 指令会直接 new Tooltip()，类必须先注册
if (!customElements.get('ce-tooltip')) customElements.define('ce-tooltip', Tooltip)

async function mountSlider(props: Record<string, any> = {}) {
  const el = new Slider() as any
  Object.assign(el, { tooltip: false, ...props })
  document.body.appendChild(el)
  await flush()
  return el
}

describe('ce-slider appearance variants', () => {
  it('default 保持原有粗轨道与方形手柄', async () => {
    const el = await mountSlider()
    const root = el.renderRoot as HTMLElement
    const track = root.querySelector('.ce-form-slider-track') as HTMLElement
    const thumb = root.querySelector('.ce-form-slider-thumb') as HTMLElement
    expect(root.classList.contains('ce-form-slider-line')).toBe(false)
    expect(root.classList.contains('ce-form-slider-ring')).toBe(false)
    expect(track.style.height).toBe('5px')
    expect(thumb.style.minWidth).toBe('18px')
    expect(thumb.style.minHeight).toBe('18px')
    el.remove()
  })

  it('line 使用 2px 细轨道、药丸手柄和竖向刻度', async () => {
    const el = await mountSlider({ appearance: 'line', min: 0, max: 100, step: 20, showTicks: true })
    const root = el.renderRoot as HTMLElement
    const track = root.querySelector('.ce-form-slider-track') as HTMLElement
    const thumb = root.querySelector('.ce-form-slider-thumb') as HTMLElement
    const ticks = root.querySelectorAll('.ce-form-slider-tick') as NodeListOf<HTMLElement>
    expect(root.classList.contains('ce-form-slider-line')).toBe(true)
    expect(track.style.height).toBe('2px')
    expect(thumb.style.minWidth).toBe('12px')
    expect(thumb.style.minHeight).toBe('24px')
    expect(thumb.style.borderRadius).toBe('var(--ce-round-pill)')
    expect(ticks.length).toBe(4)
    expect(ticks[0].style.width).toBe('1px')
    expect(ticks[0].style.height).toBe('6px')
    el.remove()
  })

  it('ring 使用 6px 轨道、28px 圆形手柄并渲染中心圆点', async () => {
    const el = await mountSlider({ appearance: 'ring' })
    const root = el.renderRoot as HTMLElement
    const track = root.querySelector('.ce-form-slider-track') as HTMLElement
    const thumb = root.querySelector('.ce-form-slider-thumb') as HTMLElement
    expect(root.classList.contains('ce-form-slider-ring')).toBe(true)
    expect(track.style.height).toBe('6px')
    expect(thumb.style.minWidth).toBe('28px')
    expect(thumb.style.minHeight).toBe('28px')
    expect(thumb.style.borderRadius).toBe('50%')
    expect(thumb.querySelector('.ce-form-slider-thumb-dot')).toBeTruthy()
    el.remove()
  })

  it('vertical 下 line 手柄与刻度方向交换', async () => {
    const el = await mountSlider({ appearance: 'line', vertical: true, min: 0, max: 100, step: 20, showTicks: true })
    const root = el.renderRoot as HTMLElement
    const control = root.querySelector('.ce-form-slider-control') as HTMLElement
    const thumb = root.querySelector('.ce-form-slider-thumb') as HTMLElement
    const tick = root.querySelector('.ce-form-slider-tick') as HTMLElement
    expect(control.style.width).toBe('24px')
    expect(thumb.style.minWidth).toBe('24px')
    expect(thumb.style.minHeight).toBe('12px')
    expect(tick.style.width).toBe('6px')
    expect(tick.style.height).toBe('1px')
    el.remove()
  })

  it('显式 track-size / thumb-size / thumb-radius 覆盖变体默认值', async () => {
    const el = await mountSlider({ appearance: 'ring', trackSize: 10, thumbSize: 20, thumbRadius: 4 })
    const root = el.renderRoot as HTMLElement
    const track = root.querySelector('.ce-form-slider-track') as HTMLElement
    const thumb = root.querySelector('.ce-form-slider-thumb') as HTMLElement
    expect(track.style.height).toBe('10px')
    expect(thumb.style.minWidth).toBe('20px')
    expect(thumb.style.minHeight).toBe('20px')
    expect(thumb.style.borderRadius).toBe('4px')
    el.remove()
  })

  it('暴露内部 part，外部可通过 ::part 定制样式', async () => {
    const el = await mountSlider({
      appearance: 'ring', min: 0, max: 100, step: 25, showTicks: true,
      marks: { 0: '小', 100: '大' },
    })
    const root = el.renderRoot as HTMLElement
    expect(root.getAttribute('part')).toBe('root')
    const parts = ['prepend', 'control', 'track', 'track-filled', 'tick', 'thumb', 'thumb-dot', 'append', 'marks', 'mark'] as const
    for (const part of parts) {
      expect(root.querySelector(`[part="${part}"]`), `part=${part}`).toBeTruthy()
    }
    expect((root.querySelector('.ce-form-slider-thumb-dot') as HTMLElement).getAttribute('part')).toBe('thumb-dot')
    el.remove()
  })

  it('非法 appearance 回落 default', async () => {
    const el = await mountSlider({ appearance: 'unknown' })
    const root = el.renderRoot as HTMLElement
    expect(root.classList.contains('ce-form-slider-line')).toBe(false)
    expect(root.classList.contains('ce-form-slider-ring')).toBe(false)
    expect((root.querySelector('.ce-form-slider-track') as HTMLElement).style.height).toBe('5px')
    el.remove()
  })
})

