import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const routerMock = vi.hoisted(() => ({
  mode: 'ready' as 'ready' | 'uninitialized' | 'unavailable',
  push: vi.fn()
}))

import '../.generated/entries/ce-card'
import { setNavigator } from '../src/utils/navigation'

describe('ce-card 可选路由', () => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    routerMock.mode = 'ready'
    routerMock.push.mockReset().mockResolvedValue(undefined)
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    setNavigator(() => {
      if (routerMock.mode === 'unavailable') throw new Error('no navigator registered')
      if (routerMock.mode === 'uninitialized') return null
      return { push: routerMock.push }
    })
  })

  afterEach(() => {
    setNavigator(null)
    consoleError.mockRestore()
    document.body.innerHTML = ''
  })

  function cardWithTo() {
    const card = document.createElement('ce-card') as any
    card.to = '/detail'
    return card
  }

  it('宿主安装并初始化 router 时调用 push', async () => {
    await cardWithTo().onClick()
    expect(routerMock.push).toHaveBeenCalledWith('/detail')
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('router 未初始化时静默不跳转', async () => {
    routerMock.mode = 'uninitialized'
    await expect(cardWithTo().onClick()).resolves.toBeUndefined()
    expect(routerMock.push).not.toHaveBeenCalled()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('未注册导航器时静默不跳转', async () => {
    routerMock.mode = 'unavailable'
    await expect(cardWithTo().onClick()).resolves.toBeUndefined()
    expect(routerMock.push).not.toHaveBeenCalled()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('已加载 router 的真实跳转失败仍输出错误', async () => {
    const error = new Error('navigation aborted')
    routerMock.push.mockRejectedValue(error)
    await expect(cardWithTo().onClick()).resolves.toBeUndefined()
    expect(consoleError).toHaveBeenCalledWith("[compelem-ui] navigation failed for '/detail':", error)
  })

  it('header 插槽取代 title/subtitle 并参与头部判空', async () => {
    const card = document.createElement('ce-card') as any
    card.title = 'fallback title'
    card.subtitle = 'fallback subtitle'
    card.innerHTML = '<div slot="header" id="custom-header">自定义头部</div><p>正文</p>'
    document.body.append(card)
    await new Promise(resolve => setTimeout(resolve, 20))

    const header = card.shadowRoot.querySelector('header')
    const headerSlot = header.querySelector('slot[name="header"]')
    expect(header.hasAttribute('visible')).toBe(true)
    expect(headerSlot.assignedElements()[0].id).toBe('custom-header')
    expect(header.querySelector('h3')).toBeNull()
    expect(header.querySelector('p')).toBeNull()
  })

  it('仅设置 title 时不渲染空 subtitle', async () => {
    const card = document.createElement('ce-card') as any
    card.title = '项目成员'
    card.innerHTML = '<div>正文</div>'
    document.body.append(card)
    await new Promise(resolve => setTimeout(resolve, 20))

    const header = card.shadowRoot.querySelector('header')
    expect(header.querySelector('h3')?.textContent).toBe('项目成员')
    expect(header.querySelector('p')).toBeNull()
  })

  it('subtitle 插槽取代默认 subtitle 且不留下空段落', async () => {
    const card = document.createElement('ce-card') as any
    card.title = '项目概况'
    card.subtitle = 'fallback subtitle'
    card.innerHTML = '<p slot="subtitle" id="custom-subtitle">自定义描述</p><div>正文</div>'
    document.body.append(card)
    await new Promise(resolve => setTimeout(resolve, 20))

    const header = card.shadowRoot.querySelector('header')
    const subtitleSlot = header.querySelector('slot[name="subtitle"]')
    expect(subtitleSlot.assignedElements()[0].id).toBe('custom-subtitle')
    expect(header.querySelector('p')).toBeNull()
  })
})
