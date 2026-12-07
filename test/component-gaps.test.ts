import { afterEach, describe, expect, it, vi } from 'vitest'
import '../.generated/entries/ce-stack'
import '../.generated/entries/ce-descriptions'
import '../.generated/entries/ce-descriptions-item'
import '../.generated/entries/ce-result'
import '../.generated/entries/ce-text'
import '../.generated/entries/ce-img'
import { collectTags, compelemUi, createImportScript, resolveTag } from '../src/resolver'
import { flush } from './helpers'

function mount(html: string): HTMLDivElement {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host
}

afterEach(() => {
  document.body.innerHTML = ''
  document.body.style.overflow = ''
  vi.restoreAllMocks()
})

describe('ce-stack', () => {
  it('属性落到宿主，子项原样保留', async () => {
    const host = mount(`<ce-stack direction="column" size="lg" wrap align="start" justify="between"><span>a</span><span>b</span></ce-stack>`)
    await flush()
    const stack = host.querySelector('ce-stack')!
    expect(stack.getAttribute('direction')).toBe('column')
    expect(stack.getAttribute('size')).toBe('lg')
    expect(stack.hasAttribute('wrap')).toBe(true)
    expect(stack.children.length).toBe(2)
  })

  it('默认档位是 md / row', async () => {
    const host = mount(`<ce-stack><span>a</span></ce-stack>`)
    await flush()
    const stack = host.querySelector('ce-stack')!
    expect((stack as any).direction).toBe('row')
    expect((stack as any).size).toBe('md')
  })
})

describe('ce-text', () => {
  it('lines 折叠时把行数与 box 内联到内容节点', async () => {
    const host = mount(`<ce-text lines="2">多行文本内容</ce-text>`)
    await flush()
    const content = host.querySelector('ce-text')!.shadowRoot!.querySelector<HTMLElement>('.ce-text__content')!
    expect(content.style.getPropertyValue('-webkit-line-clamp')).toBe('2')
    expect(content.style.display).toBe('-webkit-box')
    expect(content.style.overflow).toBe('hidden')
  })

  it('lines=0 不做任何裁剪', async () => {
    const host = mount(`<ce-text>普通正文</ce-text>`)
    await flush()
    const content = host.querySelector('ce-text')!.shadowRoot!.querySelector<HTMLElement>('.ce-text__content')!
    expect(content.style.getPropertyValue('-webkit-line-clamp')).toBe('')
    expect(content.style.display).not.toBe('-webkit-box')
  })

  it('无布局环境下不渲染展开按钮（内容未溢出）', async () => {
    const host = mount(`<ce-text lines="1" expandable>短文本</ce-text>`)
    await flush()
    const root = host.querySelector('ce-text')!.shadowRoot!
    expect(root.querySelector('.ce-text__action[part="toggle"]')).toBeNull()
  })

  it('copyable 调用剪贴板并派发 copy 事件', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const host = mount(`<ce-text copyable emit-native>可复制文本</ce-text>`)
    await flush(6)
    const text = host.querySelector('ce-text')!
    const payload: any[] = []
    text.addEventListener('copy', (e: any) => payload.push(e.detail))
    text.shadowRoot!.querySelector<HTMLButtonElement>('.ce-text__action[part="copy"]')!.click()
    await flush(6)
    expect(writeText).toHaveBeenCalledWith('可复制文本')
    expect(payload[0]).toMatchObject({ text: '可复制文本', ok: true })
    expect(text.shadowRoot!.querySelector<HTMLButtonElement>('.ce-text__action[part="copy"]')!.textContent).toContain('已复制')
  })
})

describe('ce-img 预览', () => {
  it('preview 渲染触发器，点击打开浮层并锁滚动', async () => {
    const host = mount(`<ce-img src="/a.png" alt="示例" preview></ce-img>`)
    await flush()
    const img = host.querySelector('ce-img')!
    const trigger = img.shadowRoot!.querySelector<HTMLButtonElement>('.ce-img__trigger')!
    expect(trigger).toBeTruthy()
    trigger.click()
    await flush(6)
    const preview = img.shadowRoot!.querySelector<HTMLElement>('.ce-img__preview')!
    expect(preview.getAttribute('role')).toBe('dialog')
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('Esc 关闭预览并恢复滚动', async () => {
    const host = mount(`<ce-img src="/a.png" preview emit-native></ce-img>`)
    await flush()
    const img = host.querySelector('ce-img')!
    img.shadowRoot!.querySelector<HTMLButtonElement>('.ce-img__trigger')!.click()
    await flush(6)
    const closed: any[] = []
    img.addEventListener('close', () => closed.push(1))
    const preview = img.shadowRoot!.querySelector<HTMLElement>('.ce-img__preview')!
    preview.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(6)
    expect(img.shadowRoot!.querySelector('.ce-img__preview')).toBeNull()
    expect(document.body.style.overflow).toBe('')
    expect(closed.length).toBe(1)
  })

  it('未开 preview 时不渲染触发器与浮层', async () => {
    const host = mount(`<ce-img src="/a.png"></ce-img>`)
    await flush()
    const img = host.querySelector('ce-img')!
    expect(img.shadowRoot!.querySelector('.ce-img__trigger')).toBeNull()
    expect(img.shadowRoot!.querySelector('.ce-img__preview')).toBeNull()
  })

  it('缩放/旋转工具栏改变预览图 transform', async () => {
    const host = mount(`<ce-img src="/a.png" preview></ce-img>`)
    await flush()
    const img = host.querySelector('ce-img')!
    img.shadowRoot!.querySelector<HTMLButtonElement>('.ce-img__trigger')!.click()
    await flush(6)
    const root = img.shadowRoot!
    root.querySelector<HTMLButtonElement>('[part="zoom-in"]')!.click()
    root.querySelector<HTMLButtonElement>('[part="rotate"]')!.click()
    await flush(6)
    const previewImg = root.querySelector<HTMLElement>('.ce-img__preview-img')!
    expect(previewImg.style.transform).toBe('scale(1.25) rotate(90deg)')
  })
})

describe('ce-descriptions', () => {
  it('column / size / bordered 落到宿主，并下推到子项', async () => {
    const host = mount(`
      <ce-descriptions column="4" size="sm" bordered label-width="6em">
        <ce-descriptions-item label="订单号">A-1024</ce-descriptions-item>
        <ce-descriptions-item label="备注" span="2">跨两列</ce-descriptions-item>
      </ce-descriptions>`)
    await flush()
    const desc = host.querySelector('ce-descriptions') as HTMLElement
    const items = host.querySelectorAll('ce-descriptions-item')
    expect(desc.style.getPropertyValue('--ce-desc-column')).toBe('4')
    expect(desc.hasAttribute('bordered')).toBe(true)
    expect(items[1].hasAttribute('bordered')).toBe(true)
    expect(items[1].getAttribute('size')).toBe('sm')
    expect(items[1].style.getPropertyValue('--ce-desc-label-width')).toBe('6em')
  })

  it('span 转成 grid-column，标签与值各自落位', async () => {
    const host = mount(`<ce-descriptions><ce-descriptions-item label="状态" span="3">已支付</ce-descriptions-item></ce-descriptions>`)
    await flush()
    const item = host.querySelector('ce-descriptions-item') as HTMLElement
    expect(item.style.gridColumn).toBe('span 3')
    const root = item.shadowRoot!
    expect(root.querySelector('.ce-desc-item__label')!.textContent).toContain('状态')
    expect(root.querySelector<HTMLElement>('.ce-desc-item__label')!.hasAttribute('hidden')).toBe(false)
  })

  it('colon=false 时给子项打 no-colon；无 label 时隐藏标签', async () => {
    const host = mount(`
      <ce-descriptions colon="false">
        <ce-descriptions-item label="创建人">张三</ce-descriptions-item>
        <ce-descriptions-item>无标签</ce-descriptions-item>
      </ce-descriptions>`)
    await flush()
    const items = host.querySelectorAll('ce-descriptions-item')
    expect(items[0].hasAttribute('no-colon')).toBe(true)
    expect(items[1].shadowRoot!.querySelector<HTMLElement>('.ce-desc-item__label')!.classList.contains('is-empty')).toBe(true)
  })

  it('label-align 下推到子项，默认 left', async () => {
    const host = mount(`
      <ce-descriptions label-align="right" label-width="6em">
        <ce-descriptions-item label="订单号">A-1024</ce-descriptions-item>
      </ce-descriptions>
      <ce-descriptions>
        <ce-descriptions-item label="订单号">A-1024</ce-descriptions-item>
      </ce-descriptions>`)
    await flush()
    const items = host.querySelectorAll('ce-descriptions-item')
    expect(items[0].getAttribute('label-align')).toBe('right')
    expect(items[1].getAttribute('label-align')).toBe('left')
  })
})

describe('ce-result', () => {
  it('404 走状态码与大号数字，副标题取内置文案', async () => {
    const host = mount(`<ce-result status="404"></ce-result>`)
    await flush()
    const result = host.querySelector('ce-result')!
    const root = result.shadowRoot!
    expect(root.querySelector('.ce-result__code')!.textContent!.trim()).toBe('404')
    expect(root.querySelector('.ce-result__title')!.classList.contains('is-empty')).toBe(true)
    expect(root.querySelector('.ce-result__sub')!.textContent!.trim().length).toBeGreaterThan(0)
    expect(root.querySelector('ce-icon')).toBeNull()
  })

  it('success 渲染图标，title/subTitle 可覆盖', async () => {
    const host = mount(`<ce-result status="success" title="提交成功" sub-title="已进入审核"></ce-result>`)
    await flush()
    const root = host.querySelector('ce-result')!.shadowRoot!
    expect(root.querySelector('.ce-result__code')).toBeNull()
    expect(root.querySelector('ce-icon')).not.toBeNull()
    expect(root.querySelector('.ce-result__title')!.textContent!.trim()).toBe('提交成功')
    expect(root.querySelector('.ce-result__sub')!.textContent!.trim()).toBe('已进入审核')
  })

  it('空内容/空操作区被隐藏，插入后恢复', async () => {
    const host = mount(`<ce-result status="info"></ce-result>`)
    await flush()
    const result = host.querySelector('ce-result')!
    const root = result.shadowRoot!
    expect(root.querySelector('.ce-result__extra')!.classList.contains('is-empty')).toBe(true)
    result.innerHTML = '<ce-button slot="extra">返回</ce-button>'
    await flush(6)
    expect(root.querySelector('.ce-result__extra')!.classList.contains('is-empty')).toBe(false)
  })
})

describe('resolver', () => {
  it('resolveTag 只映射 ce-* 前缀', () => {
    expect(resolveTag('ce-button')).toBe('compelem-ui/ce-button')
    expect(resolveTag('CE-TABLE')).toBe('compelem-ui/ce-table')
    expect(resolveTag('div')).toBeUndefined()
    expect(resolveTag('ce-')).toBeUndefined()
    expect(resolveTag('ce-button', { packageName: '@acme/ui' })).toBe('@acme/ui/ce-button')
  })

  it('collectTags 去重且保持首次出现顺序', () => {
    const html = '<ce-table></ce-table><ce-button>ok</ce-button><ce-table></ce-table>'
    expect(collectTags(html)).toEqual(['ce-table', 'ce-button'])
  })

  it('createImportScript 生成内联 module 脚本', () => {
    const script = createImportScript('<ce-button></ce-button>')
    expect(script).toContain('<script type="module">')
    expect(script).toContain("import 'compelem-ui/ce-button'")
    expect(createImportScript('<div></div>')).toBe('')
  })

  it('插件把 import 注入到 </body> 之前且保持幂等输入', () => {
    const plugin = compelemUi()
    const html = '<html><body><ce-table></ce-table></body></html>'
    const out = plugin.transformIndexHtml(html)
    expect(out.indexOf("import 'compelem-ui/ce-table'")).toBeGreaterThan(-1)
    expect(out.indexOf('compelem-ui/ce-table')).toBeLessThan(out.indexOf('</body>'))
    expect(plugin.transformIndexHtml('<html><body></body></html>')).toBe('<html><body></body></html>')
  })
})

