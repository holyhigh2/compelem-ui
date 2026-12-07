import { afterEach, describe, expect, it, vi } from 'vitest'
import { CompElem, emits, h, prop, tag } from 'compelem'
import { Checkbox } from '../src/components/form/checkbox/Checkbox'
import { Form } from '../src/components/form/Form'
import { FormItem } from '../src/components/form/FormItem'
import { Input } from '../src/components/form/input/Input'
import { flush } from './helpers'

for (const [name, ctor] of [
  ['ce-checkbox', Checkbox],
  ['ce-form', Form],
  ['ce-form-item', FormItem],
  ['ce-input', Input],
] as const) {
  if (!customElements.get(name)) customElements.define(name, ctor)
}

/**
 * 回归：组件事件有三条互不干扰的通道
 *  - 模板 `@xxx`：登记在渲染 owner 上，只有 owner 收得到
 *  - `on()/once()/off()`：登记在实例自身，监听方不是 owner / 节点被 portal 移动也收得到
 *  - 原生 `CustomEvent`：仅在非 compelem 宿主声明 `emit-native` 时派发
 */
@emits('ping', 'update:value')
@tag('test-emit-direct', true)
class EmitDirect extends CompElem {
  @prop({ model: true }) value: string = ''

  ping(arg: Record<string, any> = { value: 1 }) {
    this.emit('ping', arg)
  }

  render() {
    return h`<div>direct</div>`
  }
}

@tag('test-emit-direct-host', true)
class EmitDirectHost extends CompElem {
  templateCount = 0

  onPing = () => {
    this.templateCount++
  }

  render() {
    return h`<test-emit-direct @ping="${this.onPing}"></test-emit-direct>`
  }
}

function mount<T = any>(html: string): T {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as T
}

describe('组件事件通道', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('on() 在无 wrapperComponent 时也能收到载荷', async () => {
    const el = document.createElement('test-emit-direct') as any
    document.body.append(el)
    await flush()

    const seen: any[] = []
    el.on('ping', (arg: any) => seen.push(arg))

    el.ping({ value: 7 })

    expect(seen).toHaveLength(1)
    expect(seen[0].value).toBe(7)
    // target 是组件实例，且保持不可枚举（避免 JSON.stringify 撞环）
    expect(seen[0].target).toBe(el)
  })

  it('on() 与模板 @xxx 各触发一次，互不覆盖', async () => {
    const host = mount<any>('<test-emit-direct-host></test-emit-direct-host>')
    await flush()
    const child = host.shadowRoot!.querySelector('test-emit-direct') as any

    let local = 0
    child.on('ping', () => local++)

    child.ping({ value: 2 })

    expect(host.templateCount).toBe(1)
    expect(local).toBe(1)
  })

  it('once() 只触发一次，off() 解除订阅', async () => {
    const el = document.createElement('test-emit-direct') as any
    document.body.append(el)
    await flush()

    let count = 0
    const cb = () => count++
    el.once('ping', cb)
    el.ping()
    el.ping()
    expect(count).toBe(1)

    el.on('ping', cb)
    el.off('ping', cb)
    el.ping()
    expect(count).toBe(1)

    el.on('ping', cb)
    el.off('ping')
    el.ping()
    expect(count).toBe(1)
  })

  it('无 emit-native 时原生监听收不到（非 compelem 宿主需显式声明）', async () => {
    const el = document.createElement('test-emit-direct') as any
    document.body.append(el)
    await flush()

    const native: any[] = []
    el.addEventListener('ping', (e: any) => native.push(e.detail))
    el.ping({ value: 1 })

    expect(native).toHaveLength(0)
  })

  it('emit-native 派发原生 CustomEvent，载荷在 detail', async () => {
    const el = document.createElement('test-emit-direct') as any
    el.setAttribute('emit-native', '')
    document.body.append(el)
    await flush()

    const native: any[] = []
    el.addEventListener('ping', (e: any) => native.push(e.detail))
    el.ping({ value: 3 })

    expect(native).toHaveLength(1)
    expect(native[0].value).toBe(3)
  })

  it('local model 兜底：值留在本地；emit-native 时派发 update:value，同值不重复', async () => {
    const el = document.createElement('test-emit-direct') as any
    document.body.append(el)
    await flush()

    const updates: any[] = []
    el.addEventListener('update:value', (e: any) => updates.push(e.detail.value))

    el.value = 'abc'
    expect(el.value).toBe('abc')
    // 没有 emit-native：本地落值，但原生通道不派发
    expect(updates).toEqual([])

    el.setAttribute('emit-native', '')
    el.value = 'def'
    expect(updates).toEqual(['def'])

    el.value = 'def'
    expect(updates).toEqual(['def'])
  })

  it('原生监听回写同值不会自激', async () => {
    const el = document.createElement('test-emit-direct') as any
    el.setAttribute('emit-native', '')
    document.body.append(el)
    await flush()

    let count = 0
    el.addEventListener('update:value', (e: any) => {
      count++
      el.value = e.detail.value
    })

    el.value = 'x'

    expect(count).toBe(1)
  })

  it('FormControl 的 change 仍驱动 Form 同步（每次点击一次）', async () => {
    const host = document.createElement('div')
    host.innerHTML = '<ce-form><ce-form-item prop="agree"><ce-checkbox value="yes">同意</ce-checkbox></ce-form-item></ce-form>'
    document.body.append(host)
    await flush()

    const form = host.querySelector('ce-form') as any
    const box = host.querySelector('ce-checkbox') as any
    const spy = vi.spyOn(form, '_setChange')

    box.shadowRoot!.querySelector('input')!.click()
    await flush()

    expect(spy).toHaveBeenCalledTimes(1)
  })

  /**
   * Overlay/Dialog 会把内容搬到 document.body 再放回，触发 disconnect → reconnect。
   * 重连时父链上已没有 ce-form，若 FormItem/FormControl 再次解析会覆盖成 undefined，
   * 且会重复登记（formItems 重复 push、change 监听重复挂）。
   */
  it('父链断开后重连：FormItem 保留 form，change 仍只同步一次', async () => {
    const host = document.createElement('div')
    host.innerHTML = '<ce-form><ce-form-item prop="agree"><ce-input name="agree"></ce-input></ce-form-item></ce-form>'
    document.body.append(host)
    await flush()

    const form = host.querySelector('ce-form') as any
    const item = host.querySelector('ce-form-item') as any
    const input = host.querySelector('ce-input') as any
    form.setModel({ agree: '' })

    // 搬家：form-item 脱离 form 子树，重连时 closest 找不到 ce-form
    document.body.appendChild(item)
    await flush()

    expect(item.form).toBe(form)
    expect(form.formItems.filter((i: any) => i === item)).toHaveLength(1)

    const spy = vi.spyOn(form, '_setChange')
    const nativeInput = input.shadowRoot!.querySelector('input')!
    nativeInput.value = 'changed'
    nativeInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    nativeInput.dispatchEvent(new Event('change', { bubbles: true, composed: true }))
    await flush()

    expect(spy).toHaveBeenCalledTimes(1)
    expect(form.formModel.agree).toBe('changed')
  })
})
