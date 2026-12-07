import { afterEach, describe, expect, it } from 'vitest'
import { ConfigProvider } from '../src/components/config/ConfigProvider'
import { Button } from '../src/components/button/Button'
import { Text } from '../src/components/text/text/Text'
import { setLocale } from '../src/locale'
import { flush } from './helpers'

for (const [name, ctor] of [
  ['ce-config-provider', ConfigProvider],
  ['ce-button', Button],
  ['ce-text', Text],
] as const) {
  if (!customElements.get(name)) customElements.define(name, ctor)
}

describe('ce-config-provider', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    setLocale('zh-CN')
  })

  it('向子树提供 locale，并随 provider 更新重渲染', async () => {
    document.body.innerHTML = '<ce-config-provider locale="en-US"><ce-text copyable></ce-text></ce-config-provider>'
    await flush()

    const text = document.querySelector('ce-text') as any
    const copyLabel = () => text.shadowRoot.querySelector('[part="copy"]')!.getAttribute('aria-label')
    expect(copyLabel()).toBe('Copy')

    const provider = document.querySelector('ce-config-provider') as any
    provider.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(copyLabel()).toBe('复制')
  })

  it('size/disabled 作为默认值，不覆盖组件显式设置', async () => {
    document.body.innerHTML = `
      <ce-config-provider size="lg" disabled>
        <ce-button id="inherit">A</ce-button>
        <ce-button id="explicit" size="sm">B</ce-button>
      </ce-config-provider>
    `
    await flush()

    const inherit = document.querySelector('#inherit') as any
    const explicit = document.querySelector('#explicit') as any
    expect(inherit.size).toBe('lg')
    expect(inherit.disabled).toBe(true)
    expect(explicit.size).toBe('sm')
  })

  it('theme 写到宿主 data-theme，供 CSS 选择', async () => {
    document.body.innerHTML = '<ce-config-provider theme="dark"><ce-button>A</ce-button></ce-config-provider>'
    await flush()
    const provider = document.querySelector('ce-config-provider') as any
    expect(provider.getAttribute('data-theme')).toBe('dark')

    provider.updateProps({ theme: 'light' })
    await flush()
    expect(provider.getAttribute('data-theme')).toBe('light')
  })

  it('后续挂载的子孙继承当前配置', async () => {
    document.body.innerHTML = '<ce-config-provider size="lg" disabled></ce-config-provider>'
    await flush()

    const provider = document.querySelector('ce-config-provider')!
    const late = document.createElement('ce-button') as any
    late.textContent = 'late'
    provider.append(late)
    await flush()

    expect(late.size).toBe('lg')
    expect(late.disabled).toBe(true)
  })

  it('嵌套 provider 以最近的为准', async () => {
    document.body.innerHTML = `
      <ce-config-provider size="sm">
        <ce-button id="outer">O</ce-button>
        <ce-config-provider size="lg">
          <ce-button id="inner">I</ce-button>
        </ce-config-provider>
      </ce-config-provider>
    `
    await flush()

    expect((document.querySelector('#outer') as any).size).toBe('sm')
    expect((document.querySelector('#inner') as any).size).toBe('lg')
  })
})
