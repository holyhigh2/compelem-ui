import { afterEach, describe, expect, it } from 'vitest'
import { Text } from '../src/components/text/text/Text'
import { Segmented } from '../src/components/form/segmented/Segmented'
import { flush } from './helpers'

for (const [name, ctor] of [
  ['ce-text', Text],
  ['ce-segmented', Segmented],
] as const) {
  if (!customElements.get(name)) customElements.define(name, ctor)
}

class RecordingResizeObserver {
  static instances: RecordingResizeObserver[] = []
  disconnectCalls = 0
  constructor(public callback: ResizeObserverCallback) {
    RecordingResizeObserver.instances.push(this)
  }
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {
    this.disconnectCalls++
  }
}

const mount = (el: Element) => {
  document.body.append(el)
  return el as any
}

describe('ResizeObserver 只在销毁时释放', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    RecordingResizeObserver.instances = []
  })

  function withRecordingObserver(run: () => Promise<void>) {
    const original = (globalThis as any).ResizeObserver
    ;(globalThis as any).ResizeObserver = RecordingResizeObserver
    return run().finally(() => {
      ;(globalThis as any).ResizeObserver = original
    })
  }

  it('ce-text 断连不 disconnect，destroy 才释放', async () => {
    await withRecordingObserver(async () => {
      const el = mount(document.createElement('ce-text'))
      el.textContent = '一段文本'
      await flush()

      const ro = RecordingResizeObserver.instances.at(-1)!
      expect(ro).toBeTruthy()

      el.remove()
      await flush()
      expect(ro.disconnectCalls).toBe(0)

      el.destroy()
      expect(ro.disconnectCalls).toBe(1)
    })
  })

  it('ce-segmented 断连不 disconnect，destroy 才释放', async () => {
    await withRecordingObserver(async () => {
      const el = document.createElement('ce-segmented') as any
      el.options = [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }]
      el.value = 'a'
      mount(el)
      await flush()

      const ro = RecordingResizeObserver.instances.at(-1)
      expect(ro).toBeTruthy()
      const before = ro!.disconnectCalls

      el.remove()
      await flush()
      expect(ro!.disconnectCalls).toBe(before)

      el.destroy()
      expect(ro!.disconnectCalls).toBe(before + 1)
    })
  })
})
