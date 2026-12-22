import { describe, expect, it } from 'vitest'
import '../src/icons/all'
import { getIcon, iconCount } from '../src/icons/registry'
import { IconMap } from '../src/icons/icons'

describe('全量图标注册入口', () => {
  it('icons/all 使 IconMap 中全部图标按名可取', () => {
    expect(iconCount()).toBeGreaterThanOrEqual(Object.keys(IconMap).length)
    for (const [name, factory] of Object.entries(IconMap)) {
      expect(getIcon(name)).toBe(factory)
    }
  })
})
