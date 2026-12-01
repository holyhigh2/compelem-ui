import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-toggle'

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 30))
}

const createToggle = async () => {
  const el = document.createElement('ce-toggle') as any
  el.setAttribute('active-text', '隐藏全部')
  el.setAttribute('inactive-text', '显示全部')
  el.setAttribute('value', 'false')
  el.setAttribute('emit-native', '')
  document.body.append(el)
  await flush()
  return el
}

describe('ce-toggle', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('轨道盒模型包含内距，文案与滑块预留边距不叠加溢出', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/form/toggle/style.scss'), 'utf8')
    const track = source.match(/\n  \.ce-form-toggle-track \{([\s\S]*?)\n  \}/)?.[1]
    expect(track).toContain('box-sizing: border-box')
    expect(source).toMatch(/text-overflow: ellipsis;\s*white-space: nowrap;\s*flex: 1;\s*min-width: 0;/)
    expect(source).not.toContain('width: 90%')
  })

  it('布尔值与文案模式都同步原生选中态', async () => {
    const el = await createToggle()
    const input = el.shadowRoot.querySelector('input')

    expect(el.checked).toBe(false)
    expect(input.checked).toBe(false)

    el.value = true
    await flush()
    expect(el.checked).toBe(true)
    expect(input.checked).toBe(true)

    el.value = 'inactive'
    await flush()
    expect(el.checked).toBe(false)
    expect(input.checked).toBe(false)
  })

  it('点击后布尔 change 与 update:value 使用同一个布尔值', async () => {
    const el = await createToggle()
    el.value = false
    await flush()
    let change: any
    let update: any
    el.addEventListener('change', (event: CustomEvent) => { change = event.detail })
    el.addEventListener('update:value', (event: CustomEvent) => { update = event.detail })

    el.shadowRoot.querySelector('input').click()
    await flush()

    expect(change).toMatchObject({ value: true, checked: true })
    expect(update).toEqual({ value: true })
    expect(el.value).toBe(true)
  })
})
