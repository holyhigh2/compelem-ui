/**
 * 回归：自定义元素被摘除再挂回（keep-alive 页签切换）后，需恢复原生滚动位置。
 * 浏览器会把内部滚动容器的 scrollTop 归零，而组件内部 y 与虚拟列表仍停在旧位置，
 * 不还原就会看到「表头下内容空白」。
 */
import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-scroller'

const pause = (ms = 60) => new Promise(r => setTimeout(r, ms))

describe('ce-scroller 重新挂载位置恢复', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('从 DOM 摘除再挂回后把原生 scrollTop 还原为内部 y', async () => {
    const host = document.createElement('div')
    host.innerHTML = '<ce-scroller><div style="height:1000px">x</div></ce-scroller>'
    document.body.append(host)
    const el = host.firstElementChild as any
    const wrapper = el.shadowRoot!.querySelector('.ce-scroller-content-wrapper') as HTMLElement

    el.y = 160
    wrapper.scrollTop = 160

    // 模拟浏览器在节点摘除时清掉原生滚动位置
    host.removeChild(el)
    wrapper.scrollTop = 0
    host.appendChild(el)
    await pause()

    expect(wrapper.scrollTop).toBe(160)
  })
})