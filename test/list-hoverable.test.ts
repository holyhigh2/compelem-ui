import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-list'
import '../.generated/entries/ce-list-item'
import '../.generated/entries/ce-list-group'

const flush = async (times = 4) => {
  for (let i = 0; i < times; i++) await new Promise(r => setTimeout(r, 20))
}

const mount = (html: string) => {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host
}

describe('ce-list-item 悬浮底色（hoverable 派生）', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('value 存在即自动带 hoverable（selectable / 分组示例的默认形态）', async () => {
    const host = mount(`<ce-list selectable gap="var(--ce-spacing-xs)">
      <ce-list-header inset>分组标题</ce-list-header>
      <ce-list-group title="组 A">
        <ce-list-item heading="A-1" value="a1"></ce-list-item>
      </ce-list-group>
    </ce-list>`)
    await flush()
    const item = host.querySelector('ce-list-item')!
    expect(item.hasAttribute('hoverable')).toBe(true)
  })

  it('link / href 同样开启；纯展示项不开启', async () => {
    const host = mount(`<ce-list>
      <ce-list-item heading="链接" link></ce-list-item>
      <ce-list-item heading="外链" href="https://example.com"></ce-list-item>
      <ce-list-item heading="纯文本"></ce-list-item>
    </ce-list>`)
    await flush()
    const [link, href, plain] = [...host.querySelectorAll('ce-list-item')] as any[]
    expect(link.hasAttribute('hoverable')).toBe(true)
    expect(href.hasAttribute('hoverable')).toBe(true)
    expect(plain.hasAttribute('hoverable')).toBe(false)
  })

  it('显式 hoverable="false" 会被归一化成「无属性」，否则 [hoverable] 仍会命中', async () => {
    const host = mount(`<ce-list><ce-list-item heading="关掉" value="a" hoverable="false"></ce-list-item></ce-list>`)
    await flush()
    const item = host.querySelector('ce-list-item')!
    expect(item.hasAttribute('hoverable')).toBe(false)
    expect((item as any).hoverable).toBe(false)
  })

  it('value 后置赋值与清除会同步增删属性', async () => {
    const host = mount(`<ce-list><ce-list-item heading="动态"></ce-list-item></ce-list>`)
    await flush()
    const item = host.querySelector('ce-list-item') as any
    expect(item.hasAttribute('hoverable')).toBe(false)

    item.value = 'x'
    await flush()
    expect(item.hasAttribute('hoverable')).toBe(true)

    item.value = ''
    await flush()
    expect(item.hasAttribute('hoverable')).toBe(false)
  })

  it('作者显式写的 hoverable（无交互语义）不会被撤掉', async () => {
    const host = mount(`<ce-list><ce-list-item heading="手动" hoverable></ce-list-item></ce-list>`)
    await flush()
    const item = host.querySelector('ce-list-item') as any
    expect(item.hasAttribute('hoverable')).toBe(true)
    item.value = 'x'
    await flush()
    item.value = ''
    await flush()
    expect(item.hasAttribute('hoverable')).toBe(true)
  })
})
