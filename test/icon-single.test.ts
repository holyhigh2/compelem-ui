import { describe, expect, it } from 'vitest'
import { Search } from '../src/icons/defs/Search'
import { getIcon, hasIcon, iconCount } from '../src/icons/registry'
import '../.generated/entries/ce-icon'
import { nextFrame } from './helpers'

describe('单图标自注册', () => {
  it('导入 Search 只注册 Search', () => {
    expect(getIcon('Search')).toBe(Search)
    expect(hasIcon('Search')).toBe(true)
    expect(hasIcon('Close')).toBe(false)
    expect(iconCount()).toBe(1)
  })

  it('ce-icon 字符串引用 c-svg-search 渲染出 svg', async () => {
    const host = document.createElement('div')
    host.innerHTML = '<ce-icon svg="c-svg-search"></ce-icon>'
    document.body.append(host)
    for (let i = 0; i < 3; i++) await nextFrame()
    expect(host.querySelector('ce-icon')!.querySelector('svg')).toBeTruthy()
    document.body.innerHTML = ''
  })
})
