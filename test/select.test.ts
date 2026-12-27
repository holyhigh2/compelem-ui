import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-select'
import '../.generated/entries/ce-input-tag'
import '../.generated/entries/ce-input'
import '../.generated/entries/ce-overlay'
import '../.generated/entries/ce-list-picker'
import '../.generated/entries/ce-tag'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-progress-circular'

const flush = async (times = 5) => {
  for (let i = 0; i < times; i++) await new Promise(r => setTimeout(r, 30))
}

function mount(html: string) {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  return host.firstElementChild as any
}

/** 纯 DOM 监听组件事件必须 emit-native（见 test/form.test.ts 的说明） */
const native = (html: string) => mount(html.replace(/^<([a-z-]+)/, '<$1 emit-native'))

const DATA = [{ value: 'a', label: '甲' }, { value: 'b', label: '乙' }]

/** ce-select → ce-input-tag → ce-input → 原生 input，语义要落到最内层那一个 */
const deepInput = (el: any) => {
  const inputTag = el.shadowRoot!.querySelector('ce-input-tag')
  const ceInput = inputTag!.shadowRoot!.querySelector('ce-input')
  return ceInput!.shadowRoot!.querySelector('input')
}

describe('ce-select 折叠态取值', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('data + value 映射出对应 label', async () => {
    const el = native(`<ce-select value="b"></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    expect(el.selectLabel).toBe('乙')
  })

  it('空字符串选项显示对应 label', async () => {
    const el = native(`<ce-select value=""></ce-select>`)
    el.updateProps({ data: [{ value: '', label: '全部状态' }, ...DATA] })
    await flush()
    expect(el.selectLabel).toBe('全部状态')
  })

  it('多选时 label 汇总为数组', async () => {
    const el = native(`<ce-select multiple></ce-select>`)
    // 走 updateProps 而不是属性：value 的类型是 [String, Array, Number] 联合，
    // 属性值不会被 JSON.parse，只有 prop 赋值路径才拿得到数组语义（页面绑定即此路径）
    el.updateProps({ data: DATA, value: ['a', 'b'] })
    await flush()
    expect(el.selectLabel).toEqual(['甲', '乙'])
  })

  /** 无 data 时以默认插槽里的 option 文本为准（自定义选项写法） */
  it('option 插槽内容提供 value→label 映射', async () => {
    const el = native(`<ce-select value="b">
      <option value="a">甲</option>
      <option value="b">乙</option>
    </ce-select>`)
    await flush()
    expect(el.selectLabel).toBe('乙')
  })

  it('未知 value 不产生 label', async () => {
    const el = native(`<ce-select value="zzz"></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    expect(el.selectLabel).toBeFalsy()
  })

  it('clear 清空 value 并派发 change({label:"",value:""})', async () => {
    const el = native(`<ce-select clearable value="a"></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    const changes: any[] = []
    el.addEventListener('change', (e: any) => { if (e.detail) changes.push(e.detail) })
    el.onClear()
    await flush()
    expect(el.value).toBe('')
    // emit 会把 target 写进 detail，只断言契约字段
    expect(changes.map(c => [c.label, c.value])).toEqual([['', '']])
  })

  it('clearable + readonly：内部清空按钮可清空 Select', async () => {
    const el = native(`<ce-select clearable value="a"></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    const changes: any[] = []
    el.addEventListener('change', (e: any) => { if (e.detail) changes.push(e.detail) })
    const inputTag = el.shadowRoot!.querySelector('ce-input-tag') as any
    expect(inputTag.readonly).toBe(true)
    inputTag.onClear()
    await flush()
    expect(el.value).toBe('')
    expect(changes.map(c => [c.label, c.value])).toEqual([['', '']])
  })
})

describe('ce-select 候选面板', () => {
  afterEach(() => { document.body.innerHTML = '' })

  const open = async (el: any) => {
    el.onMouseDown({ button: 0 })
    await flush()
    return el.shadowRoot!.querySelector('.ce-picker-panel')
  }
  const fire = (el: any, key: string) => {
    el.shadowRoot!.querySelector('.ce-form-select')
      .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  }
  const GROUPED = {
    前端: [{ value: 'js', label: 'JS' }, { value: 'ts', label: 'TS' }],
    后端: [{ value: 'go', label: 'Go' }],
  }

  it('面板与输入框同树，分组渲染为 role=group，不再经 overlay', async () => {
    const el = native('<ce-select value="ts"></ce-select>')
    el.updateProps({ data: GROUPED })
    await flush()
    const panel = await open(el)
    expect(panel).toBeTruthy()
    expect(panel.getAttribute('role')).toBe('listbox')
    expect(el.shadowRoot.querySelector('ce-overlay')).toBeNull()
    const groups = [...panel.querySelectorAll('[role=group]')]
    expect(groups.length).toBe(2)
    expect(panel.querySelector('#' + CSS.escape(groups[0].getAttribute('aria-labelledby')!))).toBeTruthy()
    const opts = [...panel.querySelectorAll('[role=option]')]
    expect(opts.length).toBe(3)
    expect(opts[1].getAttribute('aria-selected')).toBe('true')
  })

  it('打开时高亮当前选中项；无选中或选中项禁用时落首个可选项', async () => {
    const activeText = (el: any) => {
      const id = el.panel.activeId
      return id ? el.shadowRoot.querySelector('#' + CSS.escape(id))?.textContent.trim() : null
    }
    const el = native('<ce-select value="go"></ce-select>')
    el.updateProps({ data: GROUPED })
    await flush()
    await open(el)
    expect(activeText(el)).toBe('Go')

    document.body.innerHTML = ''
    const el2 = native('<ce-select></ce-select>')
    el2.updateProps({ data: { 组: [{ value: 'x', label: 'X', disabled: true }, { value: 'y', label: 'Y' }] } })
    await flush()
    await open(el2)
    expect(activeText(el2)).toBe('Y')
  })

  it('方向键只走可选项（跳过组头），Enter 选中并关闭', async () => {
    const el = native('<ce-select value="js"></ce-select>')
    el.updateProps({ data: GROUPED })
    await flush()
    await open(el)
    const activeText = () => {
      const id = el.panel.activeId
      return id ? el.shadowRoot.querySelector('#' + CSS.escape(id))?.textContent.trim() : null
    }
    expect(activeText()).toBe('JS')
    fire(el, 'ArrowDown')
    await flush()
    expect(activeText()).toBe('TS')
    fire(el, 'ArrowDown')
    await flush()
    // 跨过「后端」组头直接到 Go
    expect(activeText()).toBe('Go')
    fire(el, 'Enter')
    await flush()
    expect(el.value).toBe('go')
    expect(el.selectLabel).toBe('Go')
    expect(el.shadowRoot.querySelector('.ce-picker-panel')).toBeNull()
  })

  it('多选点击累积且不关闭，再点同一项取消', async () => {
    const el = native('<ce-select multiple></ce-select>')
    el.updateProps({ data: [{ value: 'a', label: '甲' }, { value: 'b', label: '乙' }], value: ['a'] })
    await flush()
    const panel = await open(el)
    const opts = [...panel.querySelectorAll('[role=option]')]
    expect(opts[0].getAttribute('aria-selected')).toBe('true')
    opts[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(el.value).toEqual(['a', 'b'])
    expect(el.selectLabel).toEqual(['甲', '乙'])
    expect(el.shadowRoot.querySelector('.ce-picker-panel')).toBeTruthy()
    opts[0].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(el.value).toEqual(['b'])
  })

  it('多选 Shift 连选：区间对齐锚点选中态，跳过禁用项并只 emit 一次', async () => {
    const el = native('<ce-select multiple></ce-select>')
    el.updateProps({
      data: [
        { value: 'a', label: '甲' },
        { value: 'b', label: '乙' },
        { value: 'c', label: '丙', disabled: true },
        { value: 'd', label: '丁' },
        { value: 'e', label: '戊' },
        { value: 'f', label: '己' }
      ]
    })
    await flush()
    const changes: any[] = []
    el.addEventListener('change', (e: any) => { if (e.detail) changes.push(e.detail) })
    const panel = await open(el)
    const opts = () => [...el.shadowRoot!.querySelectorAll('.ce-picker-panel [role=option]')]
    const click = (i: number, shiftKey = false) => {
      opts()[i].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }))
    }
    click(0)
    await flush()
    expect(changes.length).toBe(1)
    click(4, true)
    await flush()
    expect(el.value).toEqual(['a', 'b', 'd', 'e'])
    expect(el.selectLabel).toEqual(['甲', '乙', '丁', '戊'])
    expect(changes.length).toBe(2)
    expect(changes[1].value).toEqual(['a', 'b', 'd', 'e'])
  })

  it('多选 Shift 连选：反向区间，锚点未选中时区间内已选项取消', async () => {
    const el = native('<ce-select multiple></ce-select>')
    el.updateProps({
      data: [
        { value: 'a', label: '甲' },
        { value: 'b', label: '乙' },
        { value: 'c', label: '丙' },
        { value: 'd', label: '丁' }
      ],
      value: ['a', 'b', 'c', 'd']
    })
    await flush()
    const panel = await open(el)
    const opts = () => [...el.shadowRoot!.querySelectorAll('.ce-picker-panel [role=option]')]
    // 普通点击取消 c，锚点变成未选中的 c；Shift 点 a 向上取消 a、b
    opts()[2].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(el.value).toEqual(['a', 'b', 'd'])
    opts()[0].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    await flush()
    expect(el.value).toEqual(['d'])
    expect(panel.isConnected).toBe(true)
  })

  it('多选 Shift 连选受 limit 约束：从锚点向点击项填至上限', async () => {
    const el = native('<ce-select multiple limit="3"></ce-select>')
    el.updateProps({
      data: [
        { value: 'a', label: '甲' },
        { value: 'b', label: '乙' },
        { value: 'c', label: '丙' },
        { value: 'd', label: '丁' },
        { value: 'e', label: '戊' }
      ]
    })
    await flush()
    await open(el)
    const opts = () => [...el.shadowRoot!.querySelectorAll('.ce-picker-panel [role=option]')]
    opts()[0].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    opts()[4].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    await flush()
    expect(el.value).toEqual(['a', 'b', 'c'])
  })

  it('多选 Shift 连选：锚点被过滤后退化为普通点击', async () => {
    const el = native('<ce-select multiple filterable></ce-select>')
    el.updateProps({
      data: [
        { value: 'a', label: '甲' },
        { value: 'b', label: '乙' },
        { value: 'c', label: '丙' }
      ]
    })
    await flush()
    await open(el)
    const opts = () => [...el.shadowRoot!.querySelectorAll('.ce-picker-panel [role=option]')]
    opts()[0].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(el.value).toEqual(['a'])
    // 过滤掉锚点 a，此时对 c 的 Shift 点击只按普通点击处理
    el.filterValue = '丙'
    await flush()
    opts()[0].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    await flush()
    expect(el.value).toEqual(['a', 'c'])
  })

  it('重新打开面板后 Shift 锚点重置，Shift 点击按普通点击处理', async () => {
    const el = native('<ce-select multiple></ce-select>')
    el.updateProps({
      data: [
        { value: 'a', label: '甲' },
        { value: 'b', label: '乙' },
        { value: 'c', label: '丙' }
      ]
    })
    await flush()
    await open(el)
    const opts = () => [...el.shadowRoot!.querySelectorAll('.ce-picker-panel [role=option]')]
    opts()[0].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    fire(el, 'Escape')
    await flush()
    await open(el)
    opts()[2].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    await flush()
    expect(el.value).toEqual(['a', 'c'])
  })

  it('filterable 时面板内搜索框过滤候选，组内无命中整组消失', async () => {
    const el = native('<ce-select filterable></ce-select>')
    el.updateProps({ data: GROUPED })
    await flush()
    const panel = await open(el)
    const input = panel.querySelector('.ce-select-panel__filter ce-input')
    expect(input).toBeTruthy()
    el.filterValue = 'o'
    await flush()
    const opts = [...el.shadowRoot.querySelectorAll('.ce-picker-panel [role=option]')]
    expect(opts.map(o => o.textContent.trim())).toEqual(['Go'])
    const groups = [...el.shadowRoot.querySelectorAll('.ce-picker-panel [role=group]')]
    expect(groups.length).toBe(1)
  })
})

describe('ce-select 无障碍语义', () => {
  afterEach(() => { document.body.innerHTML = '' })

  /**
   * combobox 语义必须落在 shadow 内的原生 input 上：
   * 自定义元素宿主上的 aria-* 不会被读屏当成输入框属性。
   */
  it('原生输入框带 combobox / listbox / aria-expanded 语义', async () => {
    const el = native(`<ce-select label="城市" value="a"></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    const input = deepInput(el)
    expect(input).toBeTruthy()
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-haspopup')).toBe('listbox')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.getAttribute('aria-label')).toBe('城市')
    expect(input.getAttribute('aria-disabled')).toBe('false')
    expect(input.getAttribute('aria-required')).toBe('false')
    expect(input.getAttribute('aria-invalid')).toBe('false')
  })

  it('filterable 时补 aria-autocomplete=list', async () => {
    const el = native(`<ce-select filterable></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    expect(deepInput(el).getAttribute('aria-autocomplete')).toBe('list')
  })

  it('disabled 后 aria-disabled=true', async () => {
    const el = native(`<ce-select disabled></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    expect(deepInput(el).getAttribute('aria-disabled')).toBe('true')
  })
})

describe('ce-select 面板宽度', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('字符串数字 max-width 生成带 px 的 clamp', async () => {
    const el = mount(`<ce-select max-width="240"></ce-select>`)
    el.updateProps({ data: DATA })
    await flush()
    const css = el.panelWidthCss as string
    expect(css).toMatch(/^clamp\(\d+px, \d+px, 240px\)$/)
  })

  it('字符串数字 panelWidth 生成带 px 的宽度', async () => {
    const el = mount(`<ce-select></ce-select>`)
    el.updateProps({ data: DATA, panelWidth: '240' })
    await flush()
    expect(el.panelWidthCss).toBe('240px')
  })

  it('带单位字符串保留原样', async () => {
    const el = mount(`<ce-select></ce-select>`)
    el.updateProps({ data: DATA, panelWidth: '20rem' })
    await flush()
    expect(el.panelWidthCss).toBe('20rem')
  })
})
