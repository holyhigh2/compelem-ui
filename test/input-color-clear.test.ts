import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-input-color'
import '../.generated/entries/ce-color-picker'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-button'
import '../.generated/entries/ce-card'
import '../.generated/entries/ce-divider'
import '../.generated/entries/ce-overlay'
import { nextFrame } from './helpers'

const flush = async (times = 3) => {
  for (let i = 0; i < times; i++) await nextFrame()
}

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as any
}

function clearButton(el: any): HTMLElement | null {
  const overlay = el.shadowRoot?.querySelector('ce-overlay') as any
  return overlay?.renderRoot?.querySelector('.ce-input-color-clear-button') ?? null
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-input-color clearable', () => {
  it('clear() 清空值、回写受控 value 并发 update:value', async () => {
    const el = mount('<ce-input-color emit-native value="#3b82f6"></ce-input-color>')
    await flush()

    const updates: any[] = []
    el.addEventListener('update:value', (e: any) => updates.push(e.detail))
    el.clear()
    await flush()

    expect(el.__innerValue).toBe('')
    expect(el.value).toBe('')
    expect(updates.length).toBe(1)
    expect(updates[0].value).toBe('')
  })

  it('clearable 且有值时在浮层底部渲染清空按钮，点击清空并发 clear', async () => {
    const el = mount('<ce-input-color emit-native clearable value="#3b82f6"></ce-input-color>')
    await flush()

    const button = clearButton(el)
    expect(button).toBeTruthy()
    expect(el.shadowRoot.querySelector('.ce-input-color-clear')).toBeFalsy()

    const clears: any[] = []
    el.addEventListener('clear', () => clears.push(1))
    button!.click()
    await flush()

    expect(el.__innerValue).toBe('')
    expect(clears.length).toBe(1)
    expect(clearButton(el)).toBeFalsy()
    expect(el.shadowRoot.querySelector('.ce-input-none-color')).toBeTruthy()
  })

  it('clearable 关闭或空值时无清空按钮', async () => {
    const noClearable = mount('<ce-input-color emit-native value="#3b82f6"></ce-input-color>')
    const empty = mount('<ce-input-color emit-native clearable></ce-input-color>')
    await flush()

    expect(clearButton(noClearable)).toBeFalsy()
    expect(clearButton(empty)).toBeFalsy()
  })
})
