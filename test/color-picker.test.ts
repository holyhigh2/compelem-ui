import { describe, expect, it } from 'vitest'
import { ColorPicker } from '../src/components/picker/colorpicker/ColorPicker'
import { flush } from './helpers'

if (!customElements.get('ce-color-picker')) customElements.define('ce-color-picker', ColorPicker)

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as any
}

describe('ce-color-picker 事件委托', () => {
  it('点击调色板色块按 target 定位并更新颜色', async () => {
    const el = mount('<ce-color-picker value="#ff0000"></ce-color-picker>')
    await flush()

    el.updateProps({ palettes: ['#00ff00'] })
    await flush()

    const block = el.shadowRoot.querySelector('.ce-color-picker-color-block[data-color="#00ff00"]')
    expect(block).toBeTruthy()
    block.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await flush()

    expect(el.colorString).toBe('RGB(0,255,0)')
  })

  it('色板 / 色相条 / 透明度条 pointerdown 从 target 解析，不依赖 currentTarget', async () => {
    const el = mount('<ce-color-picker value="#ff0000" show-alpha></ce-color-picker>')
    await flush()

    const swatch = el.shadowRoot.querySelector('.ce-color-picker-color-swatch')
    swatch.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, composed: true, clientX: 10, clientY: 10 })
    )
    await flush()
    expect(el.hasColor).toBe(true)

    const hue = el.shadowRoot.querySelector('.ce-color-picker-hue-belt')
    hue.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, composed: true, clientX: 10, clientY: 20 })
    )
    await flush()
    expect(el.hasColor).toBe(true)

    const alpha = el.shadowRoot.querySelector('.ce-color-picker-alpha-belt')
    const alphaEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      composed: true,
      clientX: 10,
      clientY: 40,
    })
    // offsetY 是只读计算值，jsdom 恒为 0，这里显式给出一个可见的拖动位移
    Object.defineProperty(alphaEvent, 'offsetY', { value: 100 })
    alpha.dispatchEvent(alphaEvent)
    await flush()
    expect(el.alphaValue).toBeLessThan(1)

    el.destroy()
  })
})
