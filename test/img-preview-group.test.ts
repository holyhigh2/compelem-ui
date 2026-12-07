import { afterEach, describe, expect, it } from 'vitest'

import '../.generated/entries/ce-img'
import { flush } from './helpers'

describe('ce-img 分组预览', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    document.body.style.overflow = ''
  })

  function mount(html: string): any[] {
    document.body.innerHTML = html
    return [...document.querySelectorAll('ce-img')] as any[]
  }

  function part(img: any, selector: string): HTMLElement | null {
    return img.shadowRoot.querySelector(selector)
  }

  it('同组任一张打开，序列即整组，页码对应当前图', async () => {
    const imgs = mount(`
      <div>
        <ce-img src="/a.png" preview preview-group="room"></ce-img>
        <ce-img src="/b.png" preview preview-group="room"></ce-img>
        <ce-img src="/c.png" preview preview-group="room"></ce-img>
      </div>`)
    await flush()

    imgs[1].openPreview()
    await flush()

    expect(imgs[1].previewing).toBe(true)
    expect(part(imgs[1], '.ce-img__preview-img')!.getAttribute('src')).toBe('/b.png')
    expect(part(imgs[1], '.ce-img__preview-counter')!.textContent.trim()).toBe('2 / 3')
    // 同一时刻只有被点的那一张挂浮层
    expect(imgs[0].previewing).toBe(false)
    expect(imgs[2].previewing).toBe(false)
  })

  it('上一张/下一张循环切换，并重置上一张残留的缩放', async () => {
    const imgs = mount(`
      <div>
        <ce-img src="/a.png" preview preview-group="room"></ce-img>
        <ce-img src="/b.png" preview preview-group="room"></ce-img>
        <ce-img src="/c.png" preview preview-group="room"></ce-img>
      </div>`)
    await flush()

    imgs[2].openPreview()
    await flush()
    expect(part(imgs[2], '.ce-img__preview-counter')!.textContent.trim()).toBe('3 / 3')

    // 末张的下一张回到首张
    imgs[2].nextPreview()
    await flush()
    expect(imgs[2].groupIndex).toBe(0)
    expect(part(imgs[2], '.ce-img__preview-img')!.getAttribute('src')).toBe('/a.png')

    // 首张的上一张落到末张
    imgs[2].prevPreview()
    await flush()
    expect(imgs[2].groupIndex).toBe(2)

    imgs[2].zoomIn()
    await flush()
    expect(imgs[2].scale).toBeGreaterThan(1)

    imgs[2].nextPreview()
    await flush()
    expect(imgs[2].scale).toBe(1)
    expect(imgs[2].rotate).toBe(0)
  })

  it('方向键切换，单图与异组不出导航', async () => {
    const imgs = mount(`
      <div>
        <ce-img src="/a.png" preview preview-group="left"></ce-img>
        <ce-img src="/b.png" preview preview-group="left"></ce-img>
        <ce-img src="/c.png" preview preview-group="other"></ce-img>
        <ce-img src="/d.png" preview></ce-img>
      </div>`)
    await flush()

    imgs[0].openPreview()
    await flush()
    const preview = part(imgs[0], '.ce-img__preview')!
    preview.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(imgs[0].groupIndex).toBe(1)
    expect(part(imgs[0], '.ce-img__preview-img')!.getAttribute('src')).toBe('/b.png')

    // 异组与未分组都只有自己一项
    imgs[2].openPreview()
    await flush()
    expect(part(imgs[2], '.ce-img__preview-counter')).toBeNull()
    expect(part(imgs[2], '.ce-img__preview-nav')).toBeNull()

    imgs[3].openPreview()
    await flush()
    expect(imgs[3].groupItems.length).toBe(1)
    expect(part(imgs[3], '.ce-img__preview-nav')).toBeNull()
  })

  it('切换时 preview 事件带上序号与总数', async () => {
    const imgs = mount(`
      <div>
        <ce-img src="/a.png" preview preview-group="room"></ce-img>
        <ce-img src="/b.png" preview preview-group="room"></ce-img>
      </div>`)
    await flush()

    const seen: any[] = []
    // 宿主侧监听走原生 CustomEvent 通道，需要 emit-native
    imgs[0].setAttribute('emit-native', '')
    imgs[0].addEventListener('preview', (e: any) => seen.push(e.detail))

    imgs[0].openPreview()
    await flush()
    imgs[0].nextPreview()
    await flush()

    expect(seen[0]).toMatchObject({ src: '/a.png', index: 0, total: 2 })
    expect(seen[1]).toMatchObject({ src: '/b.png', index: 1, total: 2 })
  })
})
