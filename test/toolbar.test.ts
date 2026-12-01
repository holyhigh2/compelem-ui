import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-toolbar'

const flush = async () => {
  for (let i = 0; i < 4; i++) await new Promise(resolve => setTimeout(resolve, 30))
}

const mount = (html: string) => {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.querySelector('ce-toolbar') as any
}

afterEach(() => { document.body.innerHTML = '' })

describe('ce-toolbar 高度契约', () => {
  it('默认不写死宿主高度，内部表面保留 3rem 回退', async () => {
    const el = mount('<ce-toolbar><button>操作</button></ce-toolbar>')
    await flush()
    const root = el.shadowRoot as ShadowRoot
    const css = [
      ...Array.from(root.querySelectorAll('style'), node => node.textContent || ''),
      ...Array.from(root.adoptedStyleSheets || [], sheet => Array.from(sheet.cssRules, rule => rule.cssText).join('\n')),
    ].join('\n')
    expect(el.style.height).toBe('')
    expect(css).toContain('var(--ce-toolbar-height, 3rem)')
  })

  it('高度 token 不生成覆盖它的内联高度', async () => {
    const el = mount('<ce-toolbar style="--ce-toolbar-height:auto"><button>操作</button></ce-toolbar>')
    await flush()
    expect(el.style.getPropertyValue('--ce-toolbar-height')).toBe('auto')
    expect(el.style.height).toBe('')
  })
})
