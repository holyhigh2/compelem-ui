import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-combobox'
import '../.generated/entries/ce-input'
import '../.generated/entries/ce-icon'

const flush = async (times = 6) => {
  for (let i = 0; i < times; i++) await new Promise(r => setTimeout(r, 30))
}

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as any
}

const click = (el: Element) =>
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

const DATA = [
  { value: 'js', label: 'JavaScript' },
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go' },
]

/** ce-combobox → ce-input → 原生 input */
const deepInput = (el: any): HTMLInputElement =>
  el.shadowRoot.querySelector('ce-input').shadowRoot.querySelector('input')

const panelOf = (el: any): HTMLElement | null => el.shadowRoot.querySelector('.ce-combobox-panel')
const optionsOf = (el: any): HTMLElement[] =>
  panelOf(el) ? Array.from(panelOf(el)!.querySelectorAll('[role=option]')) : []

const key = (el: any, k: string) => {
  const input = deepInput(el)
  input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, cancelable: true }))
}

const type = async (el: any, text: string) => {
  const input = deepInput(el)
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  await flush()
}

describe('ce-combobox 候选面板', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('面板内联在宿主 shadow 内并用 fixed 定位，aria 指针可解析', async () => {
    const el = mount('<ce-combobox open-on-focus="false"></ce-combobox>')
    el.updateProps({ data: DATA })
    await flush()
    el.showPanel()
    await flush()

    const panel = panelOf(el)
    expect(panel).toBeTruthy()
    expect(el.shadowRoot.contains(panel!)).toBe(true)
    expect(panel!.style.position).toBe('fixed')
    expect(el.shadowRoot.querySelector('ce-overlay')).toBeNull()

    const input = deepInput(el)
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(el.panel.panelId)
    expect(el.shadowRoot.querySelector('#' + el.panel.panelId)).toBeTruthy()

    const active = input.getAttribute('aria-activedescendant')
    expect(active).toBeTruthy()
    expect(panel!.querySelector('#' + active!)).toBeTruthy()
  })

  it('输入即过滤，键盘 ↓ + Enter 选中并回填 label', async () => {
    const el = mount('<ce-combobox open-on-focus="false"></ce-combobox>')
    el.updateProps({ data: DATA })
    await flush()
    el.showPanel()
    await flush()

    await type(el, 'script')
    expect(optionsOf(el).map(o => o.textContent!.trim())).toEqual(['JavaScript', 'TypeScript'])

    // 过滤后首项已自动高亮，方向键在其基础上移动
    expect(el.panel.active?.value).toBe('js')
    key(el, 'ArrowDown')
    await flush()
    const activeId = deepInput(el).getAttribute('aria-activedescendant')
    expect(panelOf(el)!.querySelector('#' + activeId!)).toBeTruthy()
    expect(el.panel.active?.value).toBe('ts')

    key(el, 'Enter')
    await flush()
    expect(el.opened).toBe(false)
    expect(el.value).toBe('ts')
    expect(deepInput(el).value).toBe('TypeScript')
  })

  it('点击选项回填并关闭，焦点不离开输入框', async () => {
    const el = mount('<ce-combobox open-on-focus="false"></ce-combobox>')
    el.updateProps({ data: DATA })
    await flush()
    el.showPanel()
    await flush()

    deepInput(el).focus()
    const opt = optionsOf(el).find(o => o.textContent!.trim() === 'Go')!
    opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true }))
    click(opt)
    await flush()

    expect(el.value).toBe('go')
    expect(el.opened).toBe(false)
    expect(deepInput(el).value).toBe('Go')
    expect(document.activeElement === el || el.shadowRoot.activeElement).toBeTruthy()
  })

  it('Escape 关闭并还原为已选项文本；外部点击关闭', async () => {
    const el = mount('<ce-combobox open-on-focus="false"></ce-combobox>')
    el.updateProps({ data: DATA, value: 'ts' })
    await flush()
    expect(deepInput(el).value).toBe('TypeScript')

    el.showPanel()
    await flush()
    await type(el, 'Go')
    expect(deepInput(el).value).toBe('Go')

    key(el, 'Escape')
    await flush()
    expect(el.opened).toBe(false)
    expect(deepInput(el).value).toBe('TypeScript')

    el.showPanel()
    await flush()
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    await flush()
    expect(el.opened).toBe(false)
  })

  it('freeSolo 允许提交候选项之外的文本', async () => {
    const el = mount('<ce-combobox open-on-focus="false" free-solo></ce-combobox>')
    el.updateProps({ data: DATA })
    await flush()
    el.showPanel()
    await flush()

    await type(el, 'Rust')
    key(el, 'Enter')
    await flush()
    expect(el.value).toBe('Rust')
    expect(el.opened).toBe(false)
  })

  it('禁用项不可高亮、不可选中', async () => {
    const el = mount('<ce-combobox open-on-focus="false"></ce-combobox>')
    el.updateProps({ data: [{ value: 'x', label: '甲', disabled: true }, { value: 'y', label: '乙' }] })
    await flush()
    el.showPanel()
    await flush()

    // 打开时首个可用项就是「乙」，禁用项不会被选中
    expect(el.panel.active?.value).toBe('y')
    el.panel.first()
    expect(el.panel.active?.value).toBe('y')

    const disabled = optionsOf(el).find(o => o.textContent!.trim() === '甲')!
    click(disabled)
    await flush()
    expect(el.value).toBe('')
    expect(el.opened).toBe(true)
  })
})
