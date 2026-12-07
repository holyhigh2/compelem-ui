import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-list-picker'
import '../.generated/entries/ce-list-item'

const flush = async (times = 5) => {
  for (let i = 0; i < times; i++) await new Promise(r => setTimeout(r, 30))
}

const mount = (rows: number) => {
  const host = document.createElement('div')
  const options = Array.from({ length: rows }, (_, i) => `<option value="v${i}">选项${i + 1}</option>`).join('')
  host.innerHTML = `<ce-list-picker>${options}</ce-list-picker>`
  document.body.append(host)
  return host.firstElementChild as any
}

describe('ce-list-picker 滚动条占宽', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('showTrack 由内容总高与视口高派生，不依赖 scrollchange 回写', async () => {
    const el = mount(12)
    await flush()

    // 12 行 × (32 + 3) = 420，jsdom 无布局尺寸时视口取 rowHeight*3 兜底
    expect(el.vScrollHeight).toBeGreaterThan(0)
    expect(el.showTrack).toBe(el.vScrollHeight > el.__viewportH() + 0.5)

    // 派生值：改内容高即可翻转，没有任何"需要事件来同步"的中间状态
    el.vScrollHeight = 0
    expect(el.showTrack).toBe(false)
    el.vScrollHeight = 9999
    expect(el.showTrack).toBe(true)
  })

  it('行宽不再写内联 width，统一由 --ce-list-picker-scroll-size 驱动', async () => {
    const el = mount(12)
    await flush()
    const row = el.shadowRoot.querySelector('ce-list-item')
    expect(row).toBeTruthy()
    expect(row.getAttribute('style') || '').not.toContain('width')

    const list = el.shadowRoot.querySelector('.ce-list-picker-list-container')
    expect(list.style.getPropertyValue('--ce-list-picker-scroll-size')).toBe('10px')
  })
})
