import { afterEach, describe, expect, it } from 'vitest'
import '../.generated/entries/ce-card'
import '../.generated/entries/ce-card-grid'
import '../.generated/entries/ce-card-grid-bar'
import '../.generated/entries/ce-column-config-pane'
import '../.generated/entries/ce-field'
import '../.generated/entries/ce-list-item'
import '../.generated/entries/ce-progress-linear'
import '../.generated/entries/ce-scroller'

const flush = async (times = 6) => {
  for (let i = 0; i < times; i++) await new Promise(resolve => setTimeout(resolve, 30))
}

describe('ce-card-grid', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('注册新标签并渲染数据卡片', async () => {
    expect(customElements.get('ce-card-grid')).toBeTruthy()
    expect(customElements.get('ce-board')).toBeUndefined()

    const host = document.createElement('div')
    host.innerHTML = `<ce-card-grid title-field="title" columns="2">
      <ce-field prop="title" label="标题"></ce-field>
      <ce-field prop="status" label="状态"></ce-field>
    </ce-card-grid>`
    document.body.append(host)

    const grid = host.querySelector('ce-card-grid') as any
    grid.data = [
      { id: 1, title: '需求梳理', status: '进行中' },
      { id: 2, title: '原型设计', status: '已完成' },
    ]
    await flush()

    const cards = grid.shadowRoot.querySelectorAll('ce-card')
    expect(cards).toHaveLength(2)
    expect(cards[0].textContent).toContain('需求梳理')
    expect(cards[1].textContent).toContain('原型设计')
    expect(grid.shadowRoot.querySelector('.ce-card-grid-grid-container')).not.toBeNull()
  })

  it('注册配套工具栏且不保留旧标签', () => {
    expect(customElements.get('ce-card-grid-bar')).toBeTruthy()
    expect(customElements.get('ce-board-bar')).toBeUndefined()
  })

  it('点击卡片发出 cardclick 事件', async () => {
    const grid = document.createElement('ce-card-grid') as any
    grid.setAttribute('emit-native', '')
    grid.titleField = 'title'
    grid.data = [{ id: 7, title: '接口开发' }]
    document.body.append(grid)
    await flush()

    let detail: any
    grid.addEventListener('cardclick', (event: CustomEvent) => { detail = event.detail })
    grid.shadowRoot.querySelector('ce-card').click()

    expect(detail.data).toEqual({ id: 7, title: '接口开发' })
  })
})
