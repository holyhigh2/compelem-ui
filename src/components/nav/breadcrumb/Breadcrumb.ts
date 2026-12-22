import { bind, classes, CompElem, csscope, Csscope, emits, forEach, h, ifTrue, prop, tag, Template } from 'compelem'
import { ChevronRight } from '../../../icons/defs/ChevronRight';
import { t } from '../../../locale'
import { navigateTo } from '../../../utils/navigation'
import style from './style.scss?tmpl'

/** ce-breadcrumb 的一个面包屑项。 */
export interface BreadcrumbItem {
  key?: string | number
  label: string
  href?: string
  to?: string
  target?: string
  disabled?: boolean
}

/**
 * 面包屑导航
 * @attrs
 *  items {array} 面包屑项，每项支持 key、label、href、to、target、disabled
 *  aria-label {string} 导航可访问名称，默认随语言显示“面包屑”
 * @events
 *  click({key,index,item,event}) 点击启用链接项时触发，event 为原始点击事件
 * @slots
 *  - 预留默认插槽
 *  separator 面包屑项之间的分隔符，默认 ChevronRight 图标
 * @methods
 *  onLinkClick(event,index) 处理链接点击；普通 to 链接交给宿主注册的导航器（setNavigator）
 * @parts
 *  root 导航根节点
 *  list 面包屑列表
 *  item 面包屑项
 *  link 原生链接
 *  label 当前项或禁用项文字
 *  separator 分隔符
 * @a11y
 *  使用 nav/ol/li；最后启用项以 aria-current=page 标记且不渲染链接，
 *  禁用项同样不是链接，装饰图标与分隔符对读屏隐藏。
 * @author holyhigh2
 */
@emits('click')
@tag('ce-breadcrumb')
export class Breadcrumb extends CompElem {
  @prop({ type: Array }) items: BreadcrumbItem[] = []
  @prop ariaLabel = ''

  @csscope(Csscope.INNER)
  static get css() {
    return [style]
  }

  /** 最后启用项作为当前页；全部禁用时没有当前页。 */
  get currentIndex(): number {
    for (let index = this.items.length - 1; index >= 0; index--) {
      if (!this.items[index].disabled) return index
    }
    return -1
  }

  /**
   * 处理链接点击。href 保留浏览器默认行为；to 仅在无修饰左键时路由，
   * ctrl/meta/shift/alt、中键及已被宿主取消的点击均不拦截。
   * @param event 原始点击事件
   * @param index 链接项索引
   */
  onLinkClick(event: MouseEvent, index: number): void {
    const item = this.items[index]
    if (!item || item.disabled || index === this.currentIndex || event.defaultPrevented) return

    if (!item.href && item.to && event.button === 0 &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault()
      void navigateTo(item.to)
    }
    this.emit('click', { key: item.key, index, item, event }, event)
  }

  render(): Template {
    return h`
      <nav part="root" class="ce-breadcrumb" aria-label="${this.ariaLabel || t('breadcrumb.label')}">
        <ol part="list" class="ce-breadcrumb__list">
          ${forEach(this.items, (item: BreadcrumbItem) => item.key ?? item.label, (item: BreadcrumbItem, _key, index) => {
            const current = index === this.currentIndex
            const disabled = !!item.disabled
            const linked = !current && !disabled && !!(item.href || item.to)
            const href = item.href || item.to || undefined
            return h`
              <li part="item" class="ce-breadcrumb__item"
                ${classes({ 'is-current': current, 'is-disabled': disabled })}
                ${bind({ 'aria-disabled': disabled ? 'true' : null })} aria-current="${current ? 'page' : 'false'}">
                ${ifTrue(linked, () => h`
                  <a part="link" class="ce-breadcrumb__link" href="${href}" target="${item.target || null}"
                    rel="${item.target === '_blank' ? 'noopener noreferrer' : null}"
                    @click="${(event: MouseEvent) => this.onLinkClick(event, index)}">${item.label}</a>
                `)}
                ${ifTrue(!linked, () => h`
                  <span part="label" class="ce-breadcrumb__label">${item.label}</span>
                `)}
                ${ifTrue(index < this.items.length - 1, () => h`
                  <span part="separator" class="ce-breadcrumb__separator" aria-hidden="true">
                    <slot name="separator"><ce-icon aria-hidden="true" .svg="${ChevronRight}"></ce-icon></slot>
                  </span>
                `)}
              </li>
            `})}
        </ol>
        <slot></slot>
      </nav>
    `
  }
}
