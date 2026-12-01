import { h } from 'compelem'
import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-icon'

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 20))
}

const firstIcon = () => h`<svg viewBox="0 0 16 16"><path d="M0 0h16v16H0z" /></svg>`
const secondIcon = () => h`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /></svg>`

describe('ce-icon', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('svg 在挂载后写入时也会渲染', async () => {
    const el = document.createElement('ce-icon') as any
    document.body.append(el)
    await flush()

    el.svg = firstIcon
    await flush()

    expect(el.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 16 16')
  })

  it('svg 工厂变化时替换已有图标', async () => {
    const el = document.createElement('ce-icon') as any
    el.svg = firstIcon
    document.body.append(el)
    await flush()
    expect(el.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 16 16')

    el.svg = secondIcon
    await flush()

    expect(el.querySelectorAll('svg')).toHaveLength(1)
    expect(el.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(el.querySelector('circle')).not.toBeNull()
  })
})
