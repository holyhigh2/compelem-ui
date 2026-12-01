import { afterEach, describe, expect, it, vi } from 'vitest'
import '../.generated/entries/ce-button'
import '../.generated/entries/ce-icon'
import '../.generated/entries/ce-progress-circular'
import '../.generated/entries/ce-overlay'
import '../.generated/entries/ce-popconfirm'
import { nextFrame } from './helpers'

const flush = async (times = 8) => {
  for (let i = 0; i < times; i++) await nextFrame()
}

function mount(attrs = '') {
  const host = document.createElement('div')
  host.innerHTML = `<ce-popconfirm emit-native title="删除记录" description="删除后可通过撤销恢复。" ${attrs}><button slot="trigger">删除</button><span slot="content">仅影响当前节点</span></ce-popconfirm>`
  document.body.append(host)
  return host
}

const click = (el: Element) => {
  el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true, button: 0 }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, button: 0 }))
}

const outsideDown = () => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, button: 0 }))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('ce-popconfirm 行为', () => {
  it('点击 trigger 打开，使用配置的 placement 并渲染内容和操作按钮', async () => {
    const host = mount('placement="top-end"')
    await flush()
    const pc = host.querySelector('ce-popconfirm') as any
    const trigger = host.querySelector('button')!
    click(trigger)
    await flush()

    expect(pc.visible).toBe(true)
    expect(pc.overlay.direction).toBe('top')
    expect(pc.overlay.startOrEnd).toBe('end')
    const panel = pc.overlay.renderRoot.querySelector('.ce-popconfirm__panel')!
    expect(panel.textContent).toContain('删除记录')
    expect(panel.textContent).toContain('删除后可通过撤销恢复。')
    expect(panel.textContent).toContain('确定')
    expect(panel.textContent).toContain('取消')
  })

  it('再次点击 trigger 关闭，不重新打开', async () => {
    const host = mount()
    await flush()
    const pc = host.querySelector('ce-popconfirm') as any
    const trigger = host.querySelector('button')!
    click(trigger)
    await flush()
    expect(pc.visible).toBe(true)

    click(trigger)
    await flush()
    expect(pc.visible).toBe(false)
  })

  it('确认和取消各派发一次事件，并关闭浮层', async () => {
    const host = mount()
    await flush()
    const pc = host.querySelector('ce-popconfirm') as any
    const trigger = host.querySelector('button')!
    const confirms = vi.fn()
    const cancels = vi.fn()
    pc.addEventListener('confirm', confirms)
    pc.addEventListener('cancel', cancels)

    click(trigger)
    await flush()
    const panel = () => pc.overlay.renderRoot.querySelector('.ce-popconfirm__panel')!
    panel().querySelectorAll('ce-button')[1].dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await flush()
    expect(confirms).toHaveBeenCalledTimes(1)
    expect(cancels).toHaveBeenCalledTimes(0)
    expect(pc.visible).toBe(false)

    click(trigger)
    await flush()
    panel().querySelectorAll('ce-button')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await flush()
    expect(confirms).toHaveBeenCalledTimes(1)
    expect(cancels).toHaveBeenCalledTimes(1)
    expect(pc.visible).toBe(false)
  })

  it('Esc 和点击外部关闭，并同步 visible', async () => {
    const host = mount()
    await flush()
    const pc = host.querySelector('ce-popconfirm') as any
    click(host.querySelector('button')!)
    await flush()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(pc.visible).toBe(false)

    click(host.querySelector('button')!)
    await flush()
    outsideDown()
    await flush()
    expect(pc.visible).toBe(false)
  })

  it('命令式 open/close 与模型更新同步，焦点关闭后归还 trigger', async () => {
    const host = mount()
    await flush()
    const pc = host.querySelector('ce-popconfirm') as any
    const trigger = host.querySelector('button')!
    const updates: boolean[] = []
    pc.addEventListener('update:visible', (e: CustomEvent) => updates.push(e.detail.value))
    trigger.focus()

    pc.open()
    await flush()
    expect(pc.visible).toBe(true)
    expect(pc.overlay.__visible).toBe(true)
    pc.close()
    await flush()
    expect(pc.visible).toBe(false)
    expect(pc.overlay.__visible).toBe(false)
    expect(document.activeElement).toBe(trigger)

    pc.updateProps({ visible: true })
    await flush()
    expect(pc.visible).toBe(true)
    expect(updates).toEqual([true, false])
  })

  it('断开后不再派发事件，重连不会累积 trigger 关闭监听', async () => {
    const host = mount()
    await flush()
    const pc = host.querySelector('ce-popconfirm') as any
    const trigger = host.querySelector('button')!
    const closes = vi.fn()
    pc.addEventListener('close', closes)
    pc.remove()
    host.append(pc)
    await flush()

    click(trigger)
    await flush()
    click(trigger)
    await flush()
    expect(closes).toHaveBeenCalledTimes(1)
    expect(pc.visible).toBe(false)
  })
})
