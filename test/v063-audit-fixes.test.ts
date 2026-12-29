import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '../.generated/entries/ce-menu'
import '../.generated/entries/ce-overlay'
import { Editable } from '../src/components/datadisplay/table/Editable'

const root = process.cwd()
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const menuItem = (menu: any, key: string) =>
  menu.renderRoot.querySelector(`li.ce-menu__item[data-key="${key}"]`) as HTMLElement

const mountMenu = (props: Record<string, any>) => {
  const el = document.createElement('ce-menu') as any
  el.setAttribute('emit-native', '')
  Object.assign(el, props)
  document.body.append(el)
  return el
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('v0.6.3 审计修正', () => {
  it('menu 样式把 :has() 与 active/focus 高亮拆开，旧浏览器只降级箭头抑制', () => {
    const scss = read('src/components/nav/menu/style.scss')
    const start = scss.indexOf(':hover:not(:has(')
    expect(start).toBeGreaterThan(-1)
    const hoverRule = scss.slice(start, scss.indexOf('}', start))
    expect(hoverRule).not.toMatch(/is-active|:focus|:focus-visible/)
    expect(scss).toMatch(/&\.is-active\s*>\s*\.ce-menu__row::before,[\s\S]{0,120}&:focus-visible\s*>\s*\.ce-menu__row::before\s*\{\s*opacity:\s*1;/)
  })

  it('menu separate 项：行体 hover 不展开，箭头 hover 展开并在离开后收起', async () => {
    const menu = mountMenu({
      inline: true,
      items: [
        {
          key: 'product',
          text: '产品',
          separate: true,
          children: [{ key: 'ecs', text: '云主机' }]
        }
      ]
    })
    await sleep(80)

    const li = menuItem(menu, 'product')
    const caret = li.querySelector('.ce-menu__cell--caret') as HTMLElement
    const sub = () => menu.renderRoot.querySelector('ul.ce-menu__list--sub[data-path="0"]')
    expect(li.classList.contains('is-selectable-parent')).toBe(true)

    const selects: any[] = []
    menu.addEventListener('select', (event: CustomEvent) => selects.push(event.detail))
    li.querySelector('.ce-menu__label')!.click()
    await sleep(60)
    expect(selects.map(s => s.key)).toEqual(['product'])
    expect(sub()).toBeNull()

    li.dispatchEvent(new MouseEvent('mouseenter'))
    await sleep(260)
    expect(sub()).toBeNull()

    caret.dispatchEvent(new MouseEvent('mouseenter'))
    await sleep(260)
    expect(sub()).not.toBeNull()

    caret.dispatchEvent(new MouseEvent('mouseleave', { relatedTarget: document.body }))
    await sleep(180)
    expect(sub()).toBeNull()
  })

  it('overlay open/openBy 共用层级计算，嵌套子层跟随父层 +1', async () => {
    const source = read('src/components/overlays/overlay/Overlay.ts')
    expect(source).toMatch(/private __applyZIndex\(/)
    expect((source.match(/__applyZIndex\(/g) ?? []).length).toBeGreaterThanOrEqual(3)

    const parent = document.createElement('div')
    parent.className = 'ce-overlay ce-overlay-visible'
    const shadow = parent.attachShadow({ mode: 'open' })
    const trigger = document.createElement('button')
    shadow.appendChild(trigger)
    document.body.appendChild(parent)

    const realGetComputedStyle = window.getComputedStyle.bind(window)
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, ...args) => {
      if (el === parent) return { zIndex: '1200', getPropertyValue: (p: string) => p === 'z-index' ? '1200' : '' } as unknown as CSSStyleDeclaration
      return realGetComputedStyle(el, ...args)
    })

    const child = document.createElement('ce-overlay') as any
    document.body.appendChild(child)
    await sleep(60)
    child.hasContentSize = () => true
    child.openBy(trigger)
    await sleep(40)

    // jsdom 会把 calc(1200 + 1) 序列化为 calc(1201)，两种结果都接受
    expect(child.renderRoot.style.getPropertyValue('z-index')).toMatch(/^calc\((1201|1200 \+ 1)\)$/)
    child.close()
    spy.mockRestore()
  })

  it('Editable._removeRows 删除成功后清空选区与 checkedCells，未删除时保持', () => {
    const makeFake = (data: any[]) => {
      const fake: any = {
        cleared: 0,
        __selectedCells: [{ rowIndex: 0, colIndex: 0, prop: 'a' }, { rowIndex: 1, colIndex: 0, prop: 'a' }],
        checkedCells: [{ rowIndex: 0, colIndex: 0, prop: 'a' }],
        innerData: data,
        data,
        getRenderColumns: () => [{ prop: 'a' }],
        emit: () => {},
        hideFocusbar: () => {},
        __clearSelector() {
          this.cleared++
          this.__selectedCells = []
        }
      }
      return fake
    }

    const removed = makeFake([{ a: '保留' }, { a: '' }])
    ;(Editable.prototype as any)._removeRows.call(removed, true)
    expect(removed.innerData).toEqual([{ a: '保留' }])
    expect(removed.data).toEqual([{ a: '保留' }])
    expect(removed.cleared).toBe(1)
    expect(removed.__selectedCells).toEqual([])
    expect(removed.checkedCells).toEqual([])

    const unchanged = makeFake([{ a: '1' }, { a: '2' }])
    ;(Editable.prototype as any)._removeRows.call(unchanged, true)
    expect(unchanged.cleared).toBe(0)
    expect(unchanged.checkedCells).toHaveLength(1)
    expect(unchanged.__selectedCells).toHaveLength(2)
  })

  it('Select slotHooks 延迟注册改走 whenDefined，不再依赖有限微任务重试', () => {
    const source = read('src/components/form/select/Select.ts')
    expect(source).toMatch(/customElements\.whenDefined/)
    expect(source).not.toMatch(/queueMicrotask\(\(\) => this\.__bindInputSlot/)
  })
})