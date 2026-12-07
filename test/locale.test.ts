import { beforeEach, describe, expect, it } from 'vitest'
import { getLocale, getMessages, setLocale, t } from '../src/locale'
import { Text } from '../src/components/text/text/Text'
import { flush } from './helpers'

if (!customElements.get('ce-text')) customElements.define('ce-text', Text)

beforeEach(() => {
  setLocale('zh-CN')
})

describe('locale', () => {
  it('默认使用 zh-CN', () => {
    expect(getLocale()).toBe('zh-CN')
    expect(t('actions.confirm')).toBe('确定')
  })

  it('支持 {param} 插值', () => {
    expect(t('pagination.total', { total: 42 })).toBe('共 42 条')
    expect(t('pagination.perPage', { size: 20 })).toBe('20 条/页')
  })

  it('切换 en-US 后读取英文文案', () => {
    setLocale('en-US')
    expect(t('actions.cancel')).toBe('Cancel')
    expect(t('pagination.total', { total: 3 })).toBe('Total 3')
  })

  it('未知 key 原样返回，便于发现漏配', () => {
    expect(t('not.exists')).toBe('not.exists')
  })

  it('可以为语言追加自定义覆盖', () => {
    setLocale('zh-CN', { 'form.required': '{label} 不能为空' })
    expect(t('form.required', { label: '用户名' })).toBe('用户名 不能为空')
    expect(getMessages()['form.required']).toBe('{label} 不能为空')
  })

  it('zh-CN 与 en-US 的 key 集合一致', () => {
    const zhKeys = Object.keys(getMessages('zh-CN')).sort()
    const enKeys = Object.keys(getMessages('en-US')).sort()
    expect(enKeys).toEqual(zhKeys)
  })

  /**
   * locale 是模块级状态，模板里的 t() 必须建立响应式依赖，
   * 否则 setLocale 后已挂载组件会一直停留在旧语言。
   */
  it('切换语言后已挂载组件自动重渲染', async () => {
    document.body.innerHTML = ''
    const el = document.createElement('ce-text') as any
    el.setAttribute('copyable', '')
    document.body.append(el)
    await flush()

    const copyLabel = () => el.shadowRoot!.querySelector('[part="copy"]')!.getAttribute('aria-label')
    expect(copyLabel()).toBe('复制')

    setLocale('en-US')
    await flush()
    expect(copyLabel()).toBe('Copy')
  })
})
