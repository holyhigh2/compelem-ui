import { ICloseable } from "@/interfaces/ICloseable";
import { classes, csscope, Csscope, emits, h, prop, query, show, state, tag, Template, watch } from "compelem";
import { each, find, isEmpty } from "myfx";
import { AppearanceElem } from "../../../base/Appearance";
import { activatable } from "../../../directives/a11y/Activatable";
import { ChevronLeft } from "../../../icons/defs/ChevronLeft";
import { ChevronRight } from "../../../icons/defs/ChevronRight";
import { t } from "../../../locale";
import { Tab } from "./Tab";
import style from "./style.scss?tmpl";
import navStripStyle from "./nav-strip.scss?tmpl";
import { FADE_CSS } from "../../../css/transition";
/**
 * 页签导航
 *
 * 页签条（滑块、下划线、卡片外观与插槽激活逻辑）由本组件自行渲染，
 * 原先依赖的 `ce-nav` 已内联，不再作为公开组件存在。
 *
 * @attrs
 *  value {string|number} 当前激活的索引，受控model属性
 *  appearance {string} 外观。tab/underlined/card
 *  vertical {boolean} 是否垂直，默认false
 *  color {string} 激活/高亮时的颜色，默认主色
 *  full {boolean} 撑满整行，默认false
 *  reversed {boolean} 是否反向，默认false
 *  closable {boolean} 是否显示关闭按钮，默认false
 *
 * @slots
 *  - 默认插槽，根元素都会作为页签项，index 属性作为跟踪索引
 *  - extra 页签条右侧的扩展区
 * @events
 *  select({label,index,node}) 选中节点时触发
 *  close({label,index,node}) 关闭页签时触发
 *
 * @a11y
 *  ce-tabs 宿主内的页签条是 role=tablist，页签是 role=tab；整组只留一个 tabindex=0 停靠点
 *  （roving tabindex），方向键在启用项间循环、Home/End 跳首尾；
 *  左右滚动按钮是 role=button 且带可访问名称，键盘可激活。
 *
 * @author holyhigh2
 */
@emits('select', 'close', 'update:value')
@tag("ce-tabs")
export class Tabs extends AppearanceElem implements ICloseable {
  @prop closable: boolean = false;
  //////////////////////////////////// props
  @prop({ type: [String, Number], model: true }) value: string | number
  appearance = "underlined"; //tab/underline/card
  @prop vertical = false;
  @prop full = false
  @prop({ type: [Boolean, String] }) ripple: boolean | string = true;
  @prop reversed = false

  @state showSlide = false

  @query('.ce-tabs-nav') navCon: HTMLElement
  @query('.ce-nav') nav: HTMLElement
  @query('.ce-nav-items') itemsEl: HTMLElement

  @csscope(Csscope.INNER)
  static get css() {
    return [style, navStripStyle, FADE_CSS];
  }
  /////////////////////////////////// watches
  // 激活色跟随 color 属性，避免与宿主其它组件的 --color 语义串色
  @watch('color')
  watchColor(nv: string) {
    this.style.setProperty('--color-nav', nv ?? '')
  }
  //总是定位到显示位置
  @watch('value')
  watchIndex(nv: string | number) {
    this.nextTick(() => {
      let activeNode = this.__tabOf(nv)
      if (activeNode) {
        this.changeTab(nv)
        this.moveToShow(activeNode)
        this.__syncIndicator(nv)
      }
    })
  }
  //////////////////////////////////// lifecycles

  render(): Template {
    return h`
      <div class="ce-tabs" ?vertical="${this.vertical}">
        <div ${show(this.showSlide, { transition: "fade" })} class="ce-tabs-slide is-left"
          ${activatable({ label: t('tabs.scrollPrev'), activate: () => this.slide('left') })}
          @click="${this.slideNav}">
          <ce-icon .svg="${ChevronLeft}" ></ce-icon>
        </div>
        <div class="ce-tabs-nav" @resize.debounce="${this.onNavResize}" @wheel="${this.onWheel}">
          <div class="ce-nav ce-nav-appearance" ${classes({
      "is-vertical": this.vertical,
      "is-horizontal": !this.vertical,
      "ce-nav-reversed": this.reversed,
      ["ce-nav-appearance-" + this.appearance]: true,
    })} role="tablist" @click="${this.onStripClick}" @keydown="${this.onNavKeydown}">
            <div class="ce-nav-container">
              <div class="ce-nav-items">
                <slot @slotchange="${this.onItemsChange}"></slot>
                <div class="ce-nav-tab-frame"></div>
              </div>
            </div>
          </div>
        </div>
        <div ${show(this.showSlide, { transition: "fade" })} class="ce-tabs-slide is-right"
          ${activatable({ label: t('tabs.scrollNext'), activate: () => this.slide('right') })}
          @click="${this.slideNav}">
          <ce-icon .svg="${ChevronRight}" ></ce-icon>
        </div>
        <div class="ce-tabs-extra" ${show(!isEmpty(this.slots.extra), { transition: "fade" })}>
          <slot name="extra"></slot>
        </div>
      </div>
    `;
  }

  mounted(): void {
    this.updateSlide()
    this.nextTick(() => this.changeTab(this.value))
  }
  //////////////////////////////////// methods
  updateSlide() {
    this.showSlide = this.nav.offsetWidth > this.navCon.offsetWidth
  }
  // density 变化时同步到已挂载页签：与 size 的 slotChange 下发一致
  @watch('density')
  watchDensity() {
    const items = (this.slots.default ?? []) as Tab[]
    each(items, (it: Tab) => {
      if (it instanceof Tab) it.setAttribute('density', this.effectiveDensity)
    })
  }
  slotChange(slot: HTMLSlotElement, name: string): void {
    let items = slot.assignedElements({ flatten: true })
    items.forEach(it => {
      if (it instanceof Tab) {
        it.setAttribute('density', this.effectiveDensity)
        it.setAttribute('size', this.size)
      }
    })
    // 增删页签后按当前 value 重算选中态与 roving tabindex：新页签带着 Tab 自己的
    // 兜底默认值（aria-selected=false / tabindex=-1）进来，不重算就会出现
    // 「整组没有 tabindex=0 停靠点」或「选中项不是 value 指向的那个」。
    this.changeTab(this.value)
  }
  onClickClose(tab: Tab) {
    this.emit('close', { label: tab.label, index: tab.index, node: tab })
  }
  onNavResize() {
    let activeNode = this.__tabOf(this.value)
    if (activeNode)
      this.moveToShow(activeNode)
    this.updateSlide()
    let maxRight = this.nav.offsetWidth - this.navCon.offsetWidth
    if (maxRight < 0) maxRight = 0
    let tLeft = parseFloat(this.nav.style.transform.replace(/translateX\(([^()]*)\)/, '$1')) || 0
    if (tLeft > 0) tLeft = 0
    if (tLeft < maxRight) tLeft = maxRight
    this.nav.style.transform = `translateX(-${tLeft}px)`
  }
  lastSelected: any
  private __wheelTimer = 0
  /**
   * 插槽页签就位后的初始化：按 value 定位激活项，同步滑块缺口与下划线，
   * 并在下一帧启用过渡（首屏缺口直接就位，不播放入场动画）。
   */
  onItemsChange(e: Event) {
    const slotRoots = (e.target as HTMLSlotElement).assignedElements({ flatten: true }) as HTMLElement[]
    if (slotRoots.length < 1) return

    let root: HTMLElement | undefined
    if (this.value != null && this.value !== '') {
      root = find(slotRoots, (r) => r.getAttribute('index') == this.value)
      // 指定的激活项还没就位（页签列表刚重建）：退回第一项会把旧页签
      // 重新激活，出现两个 active。交给 value 监听的重试处理。
      if (!root) return
    }
    const first = root || slotRoots[0]
    this._activeNav(first)
    this.updateTabNotch(first)
    requestAnimationFrame(() => this.nav.classList.add('tab-notch-ready'))

    this.updateVWidth()
    this.updateSlide()
  }
  changeTab(activeIndex: number | string) {
    // roving tabindex：整组只留一个 tabindex=0 的停靠点，其余 -1。
    // aria-selected 必须显式写 false 而不是省略，否则读屏把未选中页签也当成候选。
    each(this.slots.default, (v: Tab) => {
      const on = v.index === activeIndex
      v.classList.toggle('active', on)
      v.setAttribute('aria-selected', String(on))
      v.setAttribute('tabindex', on ? '0' : '-1')
    })
    this.lastSelected = activeIndex
  }
  /**
   * 按 index 取页签。
   *
   * 不能用 `this.nav.querySelector(':scope>[index=...]')`：页签是 ce-tabs 的
   * 光 DOM 子节点，经插槽**分发**进页签条，并没有被重新父化，所以页签条的直接
   * 子元素只有那个 <slot>，选择器恒返回 null —— 外部改 value 因此从来不同步。
   * slots.default 才是权威列表（changeTab / 键盘导航一直用的就是它）。
   */
  __tabOf(index: number | string): Tab | undefined {
    return (this.slots.default as Tab[])?.find((t: Tab) => t.index === index)
  }
  moveToShow(activeNode: HTMLElement) {
    if (!activeNode) return
    let allTabs = this.slots.default
    let navConRect = this.navCon.getBoundingClientRect()
    let activeNodeRect = activeNode.getBoundingClientRect()
    //如果当前节点加下一个节点的一半超过边界就移动
    let nextActiveNode = activeNode.nextElementSibling as HTMLElement
    let nextActiveNodeRect = nextActiveNode && allTabs.includes(nextActiveNode) ? nextActiveNode.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0 }
    let prevActiveNode = activeNode.previousElementSibling as HTMLElement
    let prevActiveNodeRect = prevActiveNode && allTabs.includes(prevActiveNode) ? prevActiveNode.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0 }
    let nodeRight = activeNodeRect.x + activeNodeRect.width + nextActiveNodeRect.width / 2
    if (nodeRight > navConRect.x + navConRect.width) {
      let tLeft = -(activeNode.offsetLeft - navConRect.width + activeNodeRect.width + nextActiveNodeRect.width / 2)
      if (tLeft < -(this.nav.offsetWidth - navConRect.width)) tLeft = -(this.nav.offsetWidth - navConRect.width)
      this.nav.style.transform = `translateX(${tLeft}px)`
    } else if (activeNodeRect.x - prevActiveNodeRect.width / 2 < navConRect.x) {
      let tLeft = -(activeNode.offsetLeft - activeNodeRect.width / 2 - prevActiveNodeRect.width / 2)
      if (tLeft > 0) tLeft = 0
      this.nav.style.transform = `translateX(${tLeft}px)`
    }
  }
  slideNav(e: MouseEvent) {
    this.slide((e.target as HTMLElement).classList.contains('is-left') ? 'left' : 'right')
  }
  slide(direction: 'left' | 'right') {
    const navConW = this.navCon.offsetWidth
    const navW = this.nav.offsetWidth
    let tLeft = parseFloat(this.nav.style.transform.replace(/translateX\(([^()]*)\)/, '$1')) || 0
    tLeft *= -1
    let sl = tLeft + (direction === 'left' ? -navConW : navConW)
    if (sl < 0) sl = 0
    if (sl > navW - navConW) sl = navW - navConW
    this.nav.style.transform = `translateX(-${sl}px)`
  }
  /**
   * 鼠标滚轮 / 触控板横滑映射为页签横向平移，免去逐个点两侧箭头。
   * - vertical 布局的页签条被 `transform:none!important` 锁死，直接跳过。
   * - 优先取横向增量 deltaX（触控板横滑），普通鼠标只有 deltaY，映射为横向。
   * - deltaMode 区分 px / 行 / 页，避免“行”模式下每次只挪 3px 几乎不动。
   * - 仅在实际发生位移时 preventDefault：到达两端后把滚动交还页面，避免卡住整页滚动。
   * - 滚动期间临时去掉 0.3s 过渡让操作跟手，停滚后再恢复。
   */
  onWheel(e: WheelEvent) {
    if (this.vertical || !this.showSlide) return
    const navConW = this.navCon.offsetWidth
    const max = this.nav.offsetWidth - navConW
    if (max <= 0) return

    // deltaMode: 0=像素, 1=行, 2=页
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? navConW : 1
    const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (!raw) return
    const delta = raw * unit

    // style.transform 形如 translateX(-Npx)，取回当前已平移的 N（正值）
    const cur = -(parseFloat(this.nav.style.transform.replace(/translateX\(([^()]*)\)/, '$1')) || 0)
    let next = cur + delta
    if (next < 0) next = 0
    if (next > max) next = max
    if (next === cur) return

    e.preventDefault()
    this.nav.style.transition = 'none'
    this.nav.style.transform = `translateX(-${next}px)`
    clearTimeout(this.__wheelTimer)
    this.__wheelTimer = window.setTimeout(() => {
      this.nav.style.transition = ''
    }, 120)
  }
  /**
   * WAI-ARIA APG 的 tablist 键盘模型：方向键在**启用**项之间循环，Home/End 跳首尾。
   * 跳过 disabled 项，否则键盘用户会停在一个点不动的页签上。
   */
  onNavKeydown(e: KeyboardEvent) {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
    if (!keys.includes(e.key)) return
    const items = (this.slots.default as Tab[]) ?? []
    const enabled = items.filter((t: Tab) => !t.disabled)
    if (enabled.length < 1) return
    e.preventDefault()
    const i = enabled.findIndex((t: Tab) => t.index === this.value)
    let next: Tab
    if (e.key === 'Home') next = enabled[0]
    else if (e.key === 'End') next = enabled[enabled.length - 1]
    else {
      // 未选中时从首/尾起步；已选中时按方向循环
      const step = e.key === 'ArrowRight' ? 1 : -1
      const from = i < 0 ? (step > 0 ? -1 : 0) : i
      next = enabled[(from + step + enabled.length) % enabled.length]
    }
    if (!next || next.index === this.value) return
    this.changeTab(next.index)
    this.moveToShow(next)
    this.value = next.index
    this.emit('select', { label: next.label, index: next.index, node: next })
  }
  /**
   * 页签点击：与旧 ce-nav 的 onClick 同口径，先启动下划线/缺口动画，
   * 再由 changeTab 落 aria 与 roving tabindex。
   */
  onStripClick(e: MouseEvent) {
    const menuItem = e.target as HTMLElement
    if (menuItem.hasAttribute('disabled')) return
    const tabs = (this.slots.default ?? []) as Tab[]
    const root = find(tabs, (t: Tab) => t.contains(menuItem) && !t.hasAttribute('unhoverable')) as Tab | undefined
    if (!root || root.disabled) return
    if (root.classList.contains('active')) return
    this._activeNav(root)
    this.changeTab(root.index)
    this.moveToShow(root)
    this.value = root.index
    this.emit('select', { label: root.label, index: root.index, node: root })
  }
  /**
   * 激活序号：外部连续改 value、插槽重建都会多次调用，只有最后一次的
   * 延时提交有效，否则晚到的旧提交会把 active 类加回旧项。
   */
  private __activeSeq = 0
  private _activeNav(node: HTMLElement) {
    const tabs = (this.slots.default ?? []) as Tab[]
    let lastActiveNode = find(tabs, (t: Tab) => t !== node && t.classList.contains('active')) as HTMLElement | undefined
    if (!lastActiveNode) {
      // changeTab 可能已把 active 类挪到 node 上，此时按「还残留着
      // 下划线宽度」找上一项，保证它的下划线能被收回
      lastActiveNode = find(tabs, (t: Tab) => {
        if (t === node) return false
        const w = parseFloat(t.style.getPropertyValue('--underline-width') || '0')
        return w > 0
      }) as HTMLElement | undefined
    }
    if (!lastActiveNode) {
      let tmp = this.__tabOf(this.value)
      if (tmp !== node) {
        lastActiveNode = tmp as HTMLElement | undefined
      }
    }
    let toLeft = lastActiveNode ? lastActiveNode.offsetLeft > node.offsetLeft : false;
    if (this.vertical) {
      toLeft = lastActiveNode ? lastActiveNode.offsetTop > node.offsetTop : false;
    }
    if (lastActiveNode && toLeft) {
      node.style.setProperty('--underline-left', '100%')
      node.style.setProperty('--underline-width', '0')
      node.classList.toggle('to-left', true)
      lastActiveNode.style.setProperty('--underline-left', '0%')
      lastActiveNode.style.setProperty('--underline-width', '0')
    } else {
      node.style.setProperty('--underline-left', '0%')
      node.style.setProperty('--underline-width', '0')
      node.classList.toggle('to-right', true)
      if (lastActiveNode) {
        lastActiveNode.style.setProperty('--underline-left', '100%')
        lastActiveNode.style.setProperty('--underline-width', '0')
      }
    }

    const seq = ++this.__activeSeq
    setTimeout(() => {
      // 已有更新的激活请求，本次延时提交作废
      if (seq !== this.__activeSeq) return;
      tabs.forEach((el) => {
        el.classList.remove("active");
        // 非当前项的下划线宽度必须归零：外部改 value 时 active 类可能已经被
        // changeTab 提前挪走，旧项宽度不收就会出现两条激活下划线
        if (el !== node) el.style.setProperty("--underline-width", "0")
      });
      node.classList.add("active");
      this.updateTabNotch(node);
      // 归位：active 下划线最终停靠在自身左/上缘。向左(上)切换时先把 left 置 100%
      // 供滑入动画，若不归位，展开的下划线会落在相邻项下方
      node.style.setProperty('--underline-left', '0%')
      this.nextTick(() => {
        this.updateVWidth()
      })
    }, 100);
  }
  // 激活项相对页签条容器的起点与长度，横向是 left/width，竖向是 top/height
  updateTabNotch(node: HTMLElement) {
    const items = this.itemsEl
    if (!items || !node) return;
    const base = items.getBoundingClientRect();
    const rect = node.getBoundingClientRect();
    const start = this.vertical ? rect.top - base.top : rect.left - base.left;
    const size = this.vertical ? rect.height : rect.width;
    this.style.setProperty("--tab-notch-start", start + "px");
    this.style.setProperty("--tab-notch-size", size + "px");
  }
  updateVWidth() {
    const tabs = (this.slots.default ?? []) as Tab[]
    tabs.forEach((v: HTMLElement) => {
      // 下划线宽度只在 active 项上展开（::after width/height:var(--underline-width)）；
      // _activeNav 先置 0 再在 active 类就位后由这里撑开，形成滑动动画。
      // 横向下划线长度=item宽；竖向（::after 用 height）长度=item高
      if (v.classList.contains("active")) {
        const len = this.vertical ? v.offsetHeight : v.offsetWidth;
        v.style.setProperty("--underline-width", len + "px");
      }
    })
  }
  /**
   * value 变化后的滑块同步：目标页签可能还没插槽就位（列表重建中），
   * 直接放弃会让滑块停在旧位置，下一帧重试几次直到目标项可用。
   */
  private __syncIndicator(nv: string | number) {
    const apply = (retry: number) => {
      if (nv !== this.value) return;
      const node = this.__tabOf(nv);
      if (!node) {
        if (retry < 3) requestAnimationFrame(() => apply(retry + 1));
        return;
      }
      this._activeNav(node);
    };
    apply(0);
  }
}
