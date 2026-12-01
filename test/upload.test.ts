import { afterEach, describe, expect, it, vi } from 'vitest'
import { CompElem, h, prop, slot, tag } from 'compelem'
import { Button } from '../src/components/button/Button'
import { Form } from '../src/components/form/Form'
import { FormItem } from '../src/components/form/FormItem'
import { Upload } from '../src/components/form/upload/Upload'
import type { UploadFile } from '../src/components/form/upload/types'
import { Icon } from '../src/components/icons_images/icon/Icon'
import { flush } from './helpers'

// 直接注册源类，避免依赖尚未生成的 upload entry。
for (const [name, ctor] of [
  ['ce-icon', Icon],
  ['ce-button', Button],
  ['ce-upload', Upload],
  ['ce-form', Form],
  ['ce-form-item', FormItem],
] as const) {
  if (!customElements.get(name)) customElements.define(name, ctor)
}

@tag('test-upload-item-slot', true)
class UploadItemSlot extends CompElem {
  @prop({ type: Array }) files: UploadFile[] = []

  render() {
    return h`<ce-upload emit-native .value="${this.files}">
      <span slot="trigger">自定义触发器</span>
      <span slot="append">追加说明</span>
      ${slot(({ file }) => h`<span class="custom-upload-item">自定义：${file.name}</span>`, 'item')}
    </ce-upload>`
  }
}

function mount(attrs = ''): Upload {
  const host = document.createElement('div')
  host.innerHTML = `<ce-upload emit-native ${attrs}></ce-upload>`
  document.body.append(host)
  return host.querySelector('ce-upload') as unknown as Upload
}

function entry(id: string, name = `${id}.txt`): UploadFile {
  return { id, name, size: 4, type: 'text/plain', status: 'selected' }
}

function inputOf(upload: Upload): HTMLInputElement {
  return upload.shadowRoot!.querySelector('input[type="file"]') as HTMLInputElement
}

function choose(upload: Upload, files: File[]) {
  const input = inputOf(upload)
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function dragEvent(type: string, files: File[]): Event {
  const event = new Event(type, { bubbles: true, cancelable: true }) as Event & {
    dataTransfer: { files: File[]; dropEffect: string }
  }
  Object.defineProperty(event, 'dataTransfer', {
    value: { files, dropEffect: 'none' },
  })
  return event
}

function details(upload: Upload, name: string): any[] {
  const values: any[] = []
  upload.addEventListener(name, (event: Event) => {
    if ((event as CustomEvent).detail) values.push((event as CustomEvent).detail)
  })
  return values
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-upload 本地文件列表', () => {
  it('初值受控渲染，外部更新回放且不修改传入数组', async () => {
    const upload = document.createElement('ce-upload') as unknown as Upload
    upload.setAttribute('emit-native', '')
    const initial = [entry('initial', '初始.txt')]
    upload.updateProps({ value: initial })
    document.body.append(upload)
    await flush()

    expect(upload.value).toEqual(initial)
    expect(upload.shadowRoot!.querySelectorAll('ul > li')).toHaveLength(1)
    expect(upload.shadowRoot!.textContent).toContain('初始.txt')
    expect(upload.shadowRoot!.textContent).toContain('4 B')

    const next = [entry('next', '更新.txt')]
    upload.updateProps({ value: next })
    await flush()
    expect(upload.getFiles()).toEqual(next)
    expect(upload.shadowRoot!.textContent).toContain('更新.txt')
    expect(upload.shadowRoot!.textContent).not.toContain('初始.txt')
    expect(initial).toEqual([entry('initial', '初始.txt')])
  })

  it('选择文件按 update:value → change → select 派发并生成不可变列表', async () => {
    const upload = mount()
    await flush()
    const updates = details(upload, 'update:value')
    const changes = details(upload, 'change')
    const selects = details(upload, 'select')
    const order: string[] = []
    const snapshots: UploadFile[][] = []
    upload.addEventListener('update:value', () => {
      order.push('update')
      snapshots.push(upload.getFiles())
    })
    upload.addEventListener('change', () => order.push('change'))
    upload.addEventListener('select', () => order.push('select'))
    const file = new File(['data'], '说明.txt', { type: 'text/plain' })

    choose(upload, [file])
    await flush()

    expect(order).toEqual(['update', 'change', 'select'])
    expect(upload.value).toHaveLength(1)
    expect(upload.value[0]).toMatchObject({ name: '说明.txt', size: 4, type: 'text/plain', status: 'selected', file })
    expect(updates[0].value).toBe(upload.value)
    expect(changes[0]).toEqual({ files: upload.value, value: upload.value })
    expect(selects[0].files).toEqual(upload.value)
    expect(selects[0].value).toBe(upload.value)
    expect(snapshots[0]).toEqual(upload.value)
  })

  it('默认 ce-button 触发原生 input.click，隐藏 input 仍可键盘聚焦', async () => {
    const upload = mount()
    await flush()
    const input = inputOf(upload)
    const open = vi.spyOn(input, 'click').mockImplementation(() => {})
    const button = upload.shadowRoot!.querySelector('ce-button')!
    const nativeButton = button.shadowRoot!.querySelector('button') as HTMLButtonElement

    nativeButton.click()
    expect(open).toHaveBeenCalledTimes(1)
    input.focus()
    expect(upload.shadowRoot!.activeElement).toBe(input)
  })

  it('拖放区域是原生按钮，点击打开文件选择器', async () => {
    const upload = mount('drag')
    await flush()
    const input = inputOf(upload)
    const open = vi.spyOn(input, 'click').mockImplementation(() => {})
    const zone = upload.shadowRoot!.querySelector<HTMLButtonElement>('[part="dropzone"]')!

    expect(zone.tagName).toBe('BUTTON')
    expect(zone.type).toBe('button')
    expect(zone.textContent).toContain('选择文件或拖拽到此处')
    expect(zone.textContent).toContain('点击选择文件')
    zone.click()
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('drag=false 只显示普通触发按钮，不渲染拖放区域', async () => {
    const upload = mount('drag="false"')
    await flush()
    expect(upload.shadowRoot!.querySelector('[part="dropzone"]')).toBeNull()
    expect(upload.shadowRoot!.querySelector('[part="trigger-button"]')).toBeTruthy()
  })

  it('accept 同时校验扩展名、MIME 和通配符，拖放共用校验', async () => {
    const upload = mount('accept=".txt,image/*"')
    await flush()
    const errors = details(upload, 'error')
    const zone = upload.shadowRoot!.querySelector('[part="dropzone"]')!

    choose(upload, [
      new File(['a'], 'a.txt', { type: 'text/plain' }),
      new File(['b'], 'b.png', { type: 'image/png' }),
      new File(['c'], 'c.pdf', { type: 'application/pdf' }),
    ])
    const over = dragEvent('dragover', [])
    zone.dispatchEvent(over)
    await flush()
    expect(over.defaultPrevented).toBe(true)
    expect(upload.shadowRoot!.querySelector('[part="dropzone"]')!.classList.contains('is-dragging')).toBe(true)

    zone.dispatchEvent(dragEvent('dragleave', []))
    zone.dispatchEvent(dragEvent('drop', [new File(['d'], 'd.svg', { type: 'image/svg+xml' })]))
    await flush()

    expect(upload.getFiles().map(file => file.name)).toEqual(['a.txt', 'b.png', 'd.svg'])
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatchObject({ code: 'accept', file: { name: 'c.pdf' } })
    expect(errors[0].message).toBeTruthy()
    expect(upload.shadowRoot!.querySelector('[part="dropzone"]')!.classList.contains('is-dragging')).toBe(false)
  })

  it('accept="*/*" 允许任意 MIME 与未知类型', async () => {
    const upload = mount('accept="*/*"')
    await flush()
    const errors = details(upload, 'error')
    choose(upload, [
      new File(['a'], 'unknown.bin'),
      new File(['b'], 'document.pdf', { type: 'application/pdf' }),
    ])
    await flush()
    expect(upload.getFiles().map(file => file.name)).toEqual(['unknown.bin', 'document.pdf'])
    expect(errors).toHaveLength(0)
  })

  it('maxSize 按字节拒绝超限文件，小于等于 0 时不限制', async () => {
    const upload = mount('max-size="4"')
    await flush()
    const errors = details(upload, 'error')
    const selects = details(upload, 'select')
    choose(upload, [new File(['12345'], 'large.txt'), new File(['1234'], 'ok.txt')])
    await flush()
    expect(upload.getFiles().map(file => file.name)).toEqual(['ok.txt'])
    expect(errors[0]).toMatchObject({ code: 'size', file: { name: 'large.txt', size: 5 } })

    upload.updateProps({ maxSize: 0 })
    choose(upload, [new File(['12345'], 'unlimited.txt')])
    await flush()
    expect(upload.getFiles()).toHaveLength(2)
    expect(selects).toHaveLength(2)
  })

  it('multiple=false 只取第一个并报告 multiple，maxCount 按现有数量限制', async () => {
    const single = mount('multiple="false"')
    await flush()
    const multipleErrors = details(single, 'error')
    choose(single, [new File(['1'], 'first.txt'), new File(['2'], 'second.txt')])
    await flush()
    expect(single.getFiles().map(file => file.name)).toEqual(['first.txt'])
    expect(multipleErrors.map(error => error.code)).toEqual(['multiple'])

    choose(single, [new File(['3'], 'replacement.txt')])
    await flush()
    expect(single.getFiles().map(file => file.name)).toEqual(['replacement.txt'])

    const limited = mount('max-count="2"')
    await flush()
    const countErrors = details(limited, 'error')
    choose(limited, [new File(['1'], 'one.txt'), new File(['2'], 'two.txt'), new File(['3'], 'three.txt')])
    await flush()
    expect(limited.getFiles()).toHaveLength(2)
    expect(countErrors.map(error => error.code)).toEqual(['count'])

    choose(limited, [new File(['4'], 'four.txt')])
    await flush()
    expect(limited.getFiles()).toHaveLength(2)
    expect(countErrors).toHaveLength(2)
    expect(countErrors[1].file.name).toBe('four.txt')
  })

  it('重置 input.value，允许再次选择同一文件', async () => {
    const upload = mount()
    await flush()
    const input = inputOf(upload)
    const reset = vi.spyOn(input, 'value', 'set')
    const selects = details(upload, 'select')
    const file = new File(['same'], 'same.txt')
    choose(upload, [file])
    choose(upload, [file])
    await flush()

    expect(reset).toHaveBeenCalledTimes(2)
    expect(reset).toHaveBeenNthCalledWith(1, '')
    expect(reset).toHaveBeenNthCalledWith(2, '')
    expect(upload.getFiles()).toHaveLength(2)
    expect(selects).toHaveLength(2)
  })

  it('removeFile 和 clear 保持不可变值并派发对应载荷', async () => {
    const upload = mount()
    await flush()
    const first = entry('first')
    const second = entry('second')
    const initial = [first, second]
    upload.updateProps({ value: initial })
    await flush()
    const updates = details(upload, 'update:value')
    const changes = details(upload, 'change')
    const removes = details(upload, 'remove')
    const clears = details(upload, 'clear')

    expect(upload.removeFile('first')).toBe(true)
    await flush()
    expect(initial).toEqual([first, second])
    expect(upload.value).not.toBe(initial)
    expect(upload.value).toEqual([second])
    expect(upload.value[0]).toBe(second)
    expect(removes[0]).toEqual({ file: first, value: [second] })

    upload.clear()
    await flush()
    expect(upload.value).toEqual([])
    expect(clears[0]).toEqual({ value: [] })
    expect(updates.map(detail => detail.value)).toEqual([[second], []])
    expect(changes.map(detail => detail.value)).toEqual([[second], []])
    expect(upload.removeFile('missing')).toBe(false)
  })

  it('setFileStatus 不可变更新进度、成功和错误状态', async () => {
    const upload = mount()
    await flush()
    const original = entry('status')
    const initial = [original]
    upload.updateProps({ value: initial })
    await flush()
    const updates = details(upload, 'update:value')
    const changes = details(upload, 'change')

    expect(upload.setFileStatus('status', 'uploading', 42)).toBe(true)
    await flush()
    const progress = upload.shadowRoot!.querySelector('[role="progressbar"]')!
    expect(progress.getAttribute('aria-valuemin')).toBe('0')
    expect(progress.getAttribute('aria-valuemax')).toBe('100')
    expect(progress.getAttribute('aria-valuenow')).toBe('42')
    expect(progress.getAttribute('aria-label')).toContain('status.txt')
    expect(progress.querySelector<HTMLElement>('[part="progress-value"]')!.style.width).toBe('42%')
    expect(upload.shadowRoot!.textContent).toContain('上传中')
    expect(original).toEqual(entry('status'))
    expect(initial).toEqual([original])
    expect(upload.value[0]).not.toBe(original)

    upload.setFileStatus('status', 'success', 100)
    await flush()
    expect(upload.shadowRoot!.textContent).toContain('已上传')
    expect(upload.shadowRoot!.querySelector('[role="progressbar"]')).toBeNull()

    upload.setFileStatus('status', 'error', undefined, '网络异常')
    await flush()
    expect(upload.shadowRoot!.textContent).toContain('网络异常')
    expect(upload.setFileStatus('missing', 'success')).toBe(false)
    expect(updates).toHaveLength(3)
    expect(changes).toHaveLength(3)
    expect(updates[2].value).toBe(upload.value)
  })

  it('disabled/readonly 禁止选择、拖放和移除，但允许宿主回写上传状态', async () => {
    for (const mode of ['disabled', 'readonly'] as const) {
      const upload = mount()
      await flush()
      upload.updateProps({ value: [entry(mode)], [mode]: true })
      await flush()
      const changes = details(upload, 'change')
      const input = inputOf(upload)
      const click = vi.spyOn(input, 'click')
      const inputOpen = new MouseEvent('click', { bubbles: true, cancelable: true })
      input.dispatchEvent(inputOpen)
      const zone = upload.shadowRoot!.querySelector('[part="dropzone"]')!
      upload.shadowRoot!.querySelector<HTMLElement>('[part="trigger"]')!.click()
      choose(upload, [new File(['x'], 'blocked.txt')])
      const drop = dragEvent('drop', [new File(['x'], 'drop.txt')])
      zone.dispatchEvent(drop)
      const remove = upload.shadowRoot!.querySelector<HTMLButtonElement>('[part="remove"]')!
      remove.click()
      await flush()

      expect(click).not.toHaveBeenCalled()
      expect(inputOpen.defaultPrevented).toBe(true)
      expect(drop.defaultPrevented).toBe(true)
      expect(remove.disabled).toBe(true)
      expect(upload.removeFile(mode)).toBe(false)
      upload.clear()
      await flush()
      expect(upload.getFiles()).toEqual([entry(mode)])
      expect(changes).toHaveLength(0)
      expect(input.disabled).toBe(mode === 'disabled')
      expect(input.getAttribute('aria-disabled')).toBe('true')

      expect(upload.setFileStatus(mode, 'uploading', 10)).toBe(true)
      expect(upload.value[0].progress).toBe(10)
    }
  })

  it('FormItem reset 的 value="" 归一为 []', async () => {
    const host = document.createElement('div')
    host.innerHTML = `<ce-form><ce-form-item prop="files"><ce-upload name="files" emit-native></ce-upload></ce-form-item></ce-form>`
    document.body.append(host)
    await flush()
    const form = host.querySelector('ce-form') as any
    const upload = host.querySelector('ce-upload') as unknown as Upload
    upload.updateProps({ value: [entry('reset')] })
    await flush()
    expect(upload.value).toHaveLength(1)

    form.reset()
    await flush()
    expect(upload.value).toEqual([])
    expect(upload.getFiles()).toEqual([])
    expect(upload.shadowRoot!.querySelectorAll('ul > li')).toHaveLength(0)

    // 同时兼容旧 FormItem 直接写入空字符串的 reset 链路。
    upload.updateProps({ value: [entry('legacy-reset')] })
    await flush()
    upload.updateProps({ value: '' })
    await flush()
    expect(upload.value).toEqual([])
    expect(upload.getFiles()).toEqual([])
  })

  it('提供键盘可达 input、语义列表、可访问移除按钮和无障碍图标', async () => {
    const upload = mount('label="附件" placeholder="请选择附件"')
    await flush()
    upload.updateProps({ value: [entry('aria')] })
    await flush()
    const input = inputOf(upload)
    const label = upload.shadowRoot!.querySelector('label')!
    const list = upload.shadowRoot!.querySelector('ul')!
    const item = upload.shadowRoot!.querySelector('li')!
    const remove = upload.shadowRoot!.querySelector<HTMLButtonElement>('[part="remove"]')!
    const icons = upload.shadowRoot!.querySelectorAll('ce-icon')

    expect(input.type).toBe('file')
    expect(input.tabIndex).toBe(0)
    expect(input.style.display).not.toBe('none')
    expect(input.hidden).toBe(false)
    expect(input.getAttribute('aria-label')).toBe('附件')
    expect(label.htmlFor).toBe(input.id)
    expect(list.tagName).toBe('UL')
    expect(item.tagName).toBe('LI')
    expect(remove.tagName).toBe('BUTTON')
    expect(remove.getAttribute('aria-label')).toContain('aria.txt')
    expect(Array.from(icons).every(icon => icon.getAttribute('aria-hidden') === 'true')).toBe(true)

    upload.updateProps({ label: '', placeholder: '上传证明' })
    await flush()
    expect(inputOf(upload).getAttribute('aria-label')).toBe('上传证明')
  })

  it('trigger/append 常驻，item({file}) 编译插槽按条目渲染并替换默认内容', async () => {
    const host = document.createElement('test-upload-item-slot')
    document.body.append(host)
    await flush()
    const upload = host.shadowRoot!.querySelector('ce-upload') as unknown as Upload
    expect(upload.shadowRoot!.querySelector('slot[name="trigger"]')).toBeTruthy()
    expect(upload.shadowRoot!.querySelector('slot[name="append"]')).toBeTruthy()
    expect(upload.shadowRoot!.querySelector<HTMLElement>('[part="trigger-button"]')!.style.display).toBe('none')

    upload.updateProps({ value: [entry('custom')] })
    await flush()
    expect(upload.shadowRoot!.querySelector('[part="item-default"]')).toBeNull()
    expect(upload.shadowRoot!.querySelector('[part="item-custom"]')!.textContent).toContain('自定义：custom.txt')
    const append = upload.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="append"]')!
    expect(append.assignedElements()[0].textContent).toContain('追加说明')
  })
})
