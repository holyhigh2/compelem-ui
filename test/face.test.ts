import { describe, expect, it } from 'vitest'
import '../.generated/entries/ce-input-tag'
import { Input } from '../src/components/form/input/Input'
import { Checkbox } from '../src/components/form/checkbox/Checkbox'
import { CheckboxGroup } from '../src/components/form/checkbox/CheckboxGroup'
import { Radio } from '../src/components/form/radio/Radio'
import { Toggle } from '../src/components/form/toggle/Toggle'
import { Slider } from '../src/components/form/slider/Slider'
import { Select } from '../src/components/form/select/Select'
import { Segmented } from '../src/components/form/segmented/Segmented'
import { Upload } from '../src/components/form/upload/Upload'
import { Tooltip } from '../src/components/overlays/tooltip/Tooltip'
import { flush } from './helpers'

for (const [name, ctor] of [
  ['ce-input', Input],
  ['ce-checkbox', Checkbox],
  ['ce-checkbox-group', CheckboxGroup],
  ['ce-radio', Radio],
  ['ce-toggle', Toggle],
  ['ce-slider', Slider],
  ['ce-select', Select],
  ['ce-segmented', Segmented],
  ['ce-upload', Upload],
  // Slider 的 tooltip 指令会直接 new Tooltip()，类必须先注册
  ['ce-tooltip', Tooltip],
] as const) {
  if (!customElements.get(name)) customElements.define(name, ctor)
}

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as any
}

/** jsdom 没有 setFormValue 实现，用实例自己的 internals 覆写来记录调用 */
function stubInternals(el: any) {
  const calls: any[] = []
  Object.defineProperty(el, 'internals', {
    configurable: true,
    value: { setFormValue: (value: any) => calls.push(value) },
  })
  return calls
}

describe('FACE（表单关联控件）', () => {
  it('input 的值变化同步给 ElementInternals', async () => {
    const el = mount('<ce-input name="username"></ce-input>') as any
    await flush()

    // static formAssociated 生效（jsdom 支持 attachInternals）
    expect(el.internals).toBeTruthy()
    const calls = stubInternals(el)

    el.updateProps({ value: 'abc' })
    expect(calls.at(-1)).toBe('abc')

    el.updateProps({ value: '' })
    expect(calls.at(-1)).toBe(null)

    const inner = el.shadowRoot.querySelector('input') as HTMLInputElement
    inner.value = 'xyz'
    inner.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    inner.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
    await flush()
    expect(calls.at(-1)).toBe('xyz')
  })

  it('checkbox 仅在选中时提交 value', async () => {
    const el = mount('<ce-checkbox name="agree" value="yes"></ce-checkbox>') as any
    await flush()

    const calls = stubInternals(el)
    const inner = el.shadowRoot.querySelector('input') as HTMLInputElement

    inner.click()
    await flush()
    expect(calls.at(-1)).toBe('yes')

    inner.click()
    await flush()
    expect(calls.at(-1)).toBe(null)
  })

  it('radio 仅在选中时提交 value', async () => {
    const el = mount('<ce-radio name="r" value="a"></ce-radio>') as any
    await flush()

    const calls = stubInternals(el)
    ;(el.shadowRoot.querySelector('input') as HTMLInputElement).click()
    await flush()
    expect(calls.at(-1)).toBe('a')
  })

  it('toggle 提交当前 value（字符串档位）', async () => {
    const el = mount(
      '<ce-toggle name="t" value="off" active-value="on" inactive-value="off"></ce-toggle>'
    ) as any
    await flush()

    const calls = stubInternals(el)
    ;(el.shadowRoot.querySelector('input') as HTMLInputElement).click()
    await flush()
    expect(calls.at(-1)).toBe('on')
  })

  it('slider 同时覆盖 updateProps 与 update:value 两条通道', async () => {
    // 关闭 tooltip：它会异步重定位，jsdom 下没有布局体系，与 FACE 无关
    const el = document.createElement('ce-slider') as any
    el.tooltip = false
    el.setAttribute('name', 's')
    el.setAttribute('value', '10')
    document.body.append(el)
    await flush()

    const calls = stubInternals(el)
    el.updateProps({ value: 20 })
    expect(calls.at(-1)).toBe('20')

    // Slider 拖动只发 update:value，不发 change
    el.emit('update:value', { value: 40 })
    expect(calls.at(-1)).toBe('40')
  })

  it('select / segmented 的模型值同步', async () => {
    const select = mount('<ce-select name="city"></ce-select>') as any
    await flush()
    const selectCalls = stubInternals(select)
    select.updateProps({ data: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] })
    select.updateProps({ value: 'b' })
    expect(selectCalls.at(-1)).toBe('b')

    const segmented = mount('<ce-segmented name="seg"></ce-segmented>') as any
    await flush()
    const segmentedCalls = stubInternals(segmented)
    segmented.updateProps({ options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] })
    segmented.updateProps({ value: 'b' })
    expect(segmentedCalls.at(-1)).toBe('b')
  })

  it('数组值以同名多值 FormData 提交', async () => {
    const el = mount('<ce-checkbox-group name="tags"></ce-checkbox-group>') as any
    await flush()

    const calls = stubInternals(el)
    el.updateProps({ value: ['a', 'b'] })
    const formData = calls.at(-1) as FormData
    expect([...formData.entries()]).toEqual([
      ['tags', 'a'],
      ['tags', 'b'],
    ])
  })

  it('upload 只提交带 File 的条目', async () => {
    const el = mount('<ce-upload name="files"></ce-upload>') as any
    await flush()

    const calls = stubInternals(el)
    const file = new File(['x'], 'a.txt', { type: 'text/plain' })
    el.updateProps({
      value: [
        { id: '1', name: 'a.txt', size: 1, type: 'text/plain', status: 'selected', file },
        { id: '2', name: 'remote.txt', size: 1, type: 'text/plain', status: 'success' },
      ],
    })

    const entries = [...(calls.at(-1) as FormData).entries()]
    expect(entries).toHaveLength(1)
    expect(entries[0][0]).toBe('files')
    expect(entries[0][1]).toBeInstanceOf(File)
  })

  it('Blob 会补上文件名再提交', async () => {
    const el = mount('<ce-input name="blob"></ce-input>') as any
    await flush()

    const calls = stubInternals(el)
    el.__applyFormValue(el.internals, new Blob(['x'], { type: 'text/plain' }))
    const value = calls.at(-1)
    expect(value).toBeInstanceOf(File)
    expect((value as File).name).toBe('blob')
  })

  it('formStateRestoreCallback 恢复值', async () => {
    const el = mount('<ce-input name="username"></ce-input>') as any
    await flush()

    const calls = stubInternals(el)
    el.formStateRestoreCallback('restored')
    expect(calls.at(-1)).toBe('restored')
  })

  it('disabled / reset 生命周期驱动控件状态', async () => {
    const el = mount('<ce-input name="username"></ce-input>') as any
    await flush()

    el.formDisabledCallback(true)
    expect(el.disabled).toBe(true)

    el.updateProps({ value: 'changed' })
    el.formResetCallback()
    await flush()
    expect(el.value).toBe('')
  })
})
