import { classes, csscope, Csscope, h, html, ifTrue, prop, tag, watch, Template } from "compelem";
import { closest, isBlank, isEmpty, isString } from "myfx";
import { APPEARANCE_LAYER, AppearanceElem, AppearanceDensity } from "../../../base/Appearance";

import { ripples } from "../../../directives/ripples/Ripples";
import { tooltip } from "../../../directives/tooltip/Tooltip";
import { IActivatable } from "../../../interfaces/IActivatable";
import { List } from "./List";
import style from "./style-item.scss?tmpl";
import { FADE_CSS } from "../../../css/transition";

/**
 * 密度档位表：`density` → [padding-block, subtitle-gap]
 *
 * `density` 同时决定行高下限（见 cssVars 写入的 `--list-item-min-height`：
 * compact 28px / default 32px / loose 40px），
 * 所以两处必须同步调整，否则会出现「行高变了但内边距没变」的错位。
 *
 * 28/32/40 是**单行项**的行高基准；两行项实际高度 = padding-block +
 * 标题 + 间距 + 副标题，恒大于此值，min-height 只当**下限**不会压矮两行项。
 * 需要整体抬高行高（如设置面板卡片行）用公开 token `--ce-list-item-min-height`，
 * 不要覆盖 min-height 属性。
 *
 * 主副间距（第二项）统一收到 2–4px：主流两行列表（WinUI 3 ListViewItem 14/12、
 * MD3 two-line 16/14）都**不加额外间距**，视觉分组靠 line-height 的半行距自然产生；
 * 标题 24.3px 行高自带上下各 3.15px、副标题 17.5px 行高自带 1.75px，无 margin 时
 * 字面间隔已有约 4.9px。旧值 default 12px 会让「组内间距 12 : 组间内距 16」= 1:1.33，
 * 两者接近到无法分层，标题与副标题会被读成两个独立条目。
 *
 * 现在的档位差异只体现在**内距**（呼吸感），间距几乎恒定：
 * compact 4/2、default 12/2、loose 16/4 → 组内:组间 = 1:2 / 1:6 / 1:4。
 * 三档条目实测高 51.8 / 67.8 / 77.8px，default 落在 MD3 的 72dp 与 WinUI 48px 之间。
 *
 * 若要改 Card（`ce-card flush`）与 `ce-list` + `ce-list-item` 的组合间距，**先**改这里。
 */
const TWO_LINE_SPACING: Record<string, [string, string]> = {
  [AppearanceDensity.Compact]: ['var(--ce-spacing-xs)', 'var(--ce-spacing-xxs)'],
  [AppearanceDensity.Default]: ['var(--ce-spacing-lg)', 'var(--ce-spacing-xxs)'],
  [AppearanceDensity.Loose]: ['var(--ce-spacing-xl)', 'var(--ce-spacing-xs)'],
};
/**
 * 列表项组件，可以单独使用
 * @attrs
 *  ripple {boolean|string} 是否启用水波效果，默认true
 *  heading {string} 主标题
 *  subheading {string} 次标题
 *  subheading-lines {number} 次标题最大展示行数，默认1 
 *  center {boolean} 内容居中，默认false
 *  active {boolean} 是否激活状态
 *  href {string} 点击后跳转的URL地址（`#` 开头按页内锚点滚动）
 *  target {string} 跳转方式，默认 `_blank`（新窗口打开）
 *  value {string} 当ce-list开启selectable后，列表项选中时的值
 *  link {boolean} 是否连接，会开启悬浮效果，默认false
 *  hoverable {boolean} 悬浮底色开关。`value` / `link` / `href` 任一存在时**自动开启**；
 *        作者显式写过的属性优先，`hoverable="false"` 可关掉。
 *  collapsed {boolean} 是否折叠，折叠后仅显示列表项图标且鼠标悬浮后会显示title，默认false
 *  disabled {boolean} 是否禁用，禁用后不可点击，默认false
 *  selectable {boolean} 是否可选择，禁用后点击不会切换激活状态
 *  tooltip {string} tooltip信息，默认空；折叠态未设置时自动回落为主标题
 *  tooltipPlacement {string} 提示框方位，默认 `right`（左侧栏向右弹出；右侧栏传 `left`）
 *  density {string} 垂直密度档位 compact/default/loose，默认 default：
 *        行高下限 28/32/40px，决定两行项内距与主副标题间距
 *  
 * @parts
 *  root 根元素
 *  prepend 左侧容器（折叠态只剩它，居中图标从这里控制）
 *  content 内容包装容器
 *  heading 主标题
 *  subheading 次标题
 *  append 右侧容器
 *  append-hover 悬浮操作区容器（与 append 同格叠放）
 *  extra 附加行容器
 * @cssvars
 *  --ce-list-item-heading-size 主标题字号，默认 --ce-font-lg-em（两行项）/ 1em（单行项）
 *  --ce-list-item-heading-color 主标题色，默认 --ce-color-text（单行项默认继承条目色）
 *  --ce-list-item-heading-line-height 两行项主标题行高，默认 1.35
 *  --ce-list-item-line-height 单行项行盒系数，默认 1.5；置 1 恢复紧凑行盒
 *  --ce-list-item-subheading-size 副标题字号，默认 --ce-font-sm-em
 *  --ce-list-item-subtitle-color 副标题色，默认 --ce-color-text-secondary
 *  --ce-list-item-subtitle-opacity 副标题不透明度，默认 1（0.6 即压暗观感）
 *  --ce-list-item-padding-inline / --ce-list-item-padding-block / --ce-list-item-subtitle-gap 行内/行间内距与主副间距
 *  --ce-list-item-min-height 行高下限，覆盖 density 档位（compact 28 / default 32 / loose 40）
 *  --ce-list-item-prepend-gap prepend 槽与内容列间距，默认 --ce-spacing-sm（8px）
 *  --ce-list-item-append-gap 内容列与 append / append-hover 列间距，默认 --ce-spacing-sm（8px）
 *  --ce-list-item-extra-gap 附加行与副标题的间距，默认 8px
 *  --ce-list-item-append-transition-duration append / append-hover 互斥切换时长，
 *        默认 var(--ce-motion-duration-fast)（120ms），缓动固定 --ce-motion-ease-standard
 *  --ce-list-item-hover-transition-duration hover 底色渐变时长，默认 .3s；
 *        折叠几何动画走列表侧的 --ce-list-transition-duration（见 ce-list），两者互不牵连
 * @slots
 *  - 主标题内容
 *  subheading 次标题内容
 *  prepend 左侧内容
 *  append 右侧内容
 *  append-hover 悬浮操作区内容：条目被悬浮（非 disabled）/ `active` / 含焦点时替换 append 显示。
 *        与 append 叠在同一格、右端对齐，列宽取两者最大值（切换时标题可用宽度不变，不会抖）；
 *        未提供时 append 行为与以前完全一致。槽内点击不冒泡到行选择。
 *  extra 附加行内容（主/副标题**下方**的整行区域，宽度 = 内容列 100%。
 *        用于设置面板这类"描述在上、宽控件独占一行"的条目；行内普通控件仍走 append。
 *        槽内子元素默认拉满行宽（width:100%），不需要的自行覆盖）
 *
 *
 * @author holyhigh2
 */
@tag("ce-list-item")
export class ListItem extends AppearanceElem implements IActivatable {
  //////////////////////////////////// props
  @prop({ type: [Boolean, String] }) ripple: boolean | string = true;
  //标题（主要内容）
  @prop heading = '';
  //副标题（次要内容）
  @prop subheading = ''
  @prop active = false
  @prop link = false
  @prop subheadingLines = 1
  @prop({ type: String }) value: string
  @prop({ type: String }) href: string
  // 跳转方式：默认新窗口，与 ce-card 一致
  @prop({ type: String }) target = '_blank'
  @prop collapsed = false
  @prop center = false
  @prop selectable = true
  @prop tooltip = ''
  @prop({ type: String }) tooltipPlacement = 'right'

  parentList: List
  rounded = true

  //////////////////////////////////// styles
  @csscope(Csscope.INNER)
  static get css() {
    return [style, FADE_CSS];
  }
  get cssVars() {
    // 只有存在副标题内容（prop 或 slot 任一）时才走两行间距；单行时全部归 0。
    // 具体档位由 `density` 从 TWO_LINE_SPACING 查表，外层可通过 CSS 变量
    // --ce-list-item-padding-block / -subtitle-gap 覆盖
    const isTwoLine = !(isEmpty(this.subheading) && isEmpty(this.slots.subheading))
    const density = this.effectiveDensity
    const [paddingBlock, subtitleGap] =
      TWO_LINE_SPACING[density] ?? TWO_LINE_SPACING[AppearanceDensity.Default]
    // 行高下限随密度档位：compact 28 / default 32 / loose 40（基准 --list-item-height 32px）。
    // 只写内部变量：公开 token --ce-list-item-min-height 留给外部覆盖，
    // 内联写公开 token 会因优先级高于外部样式表而使覆盖失效。
    const minHeight =
      density === AppearanceDensity.Compact ? 'calc(var(--list-item-height) - 4px)'
        : density === AppearanceDensity.Loose ? 'calc(var(--list-item-height) + 8px)'
          : 'var(--list-item-height)'
    return {
      '--list-item-webkit-line-clamp': this.subheadingLines,
      '--list-item-min-height': minHeight,
      '--list-item-padding-block': isTwoLine ? `var(--ce-list-item-padding-block, ${paddingBlock})` : '',
      '--list-item-subtitle-gap': isTwoLine ? `var(--ce-list-item-subtitle-gap, ${subtitleGap})` : ''
    }
  }
  /////////////////////////////////// watches
  /**
   * 可交互即带悬浮底色。
   *
   * 底色由 `appearance.scss` 的 `[appearance="pale"][hoverable]:hover::part(ce-appearance-overlay)`
   * 提供，判据是**属性存在性**，所以这里必须落到宿主属性上，不能只改内部字段。
   *
   * 为什么不在 `ce-list._syncItem()` 里统一下发：派生依据是本项自己的 props
   * （value / link / href），`mounted` 与逐 prop 的 watch 已覆盖「子项晚于列表升级」
   * 的顺序；在列表侧再写一遍就有两份真值，谁最后写谁赢。
   */
  #autoHoverable: 'author' | 'auto' | null = null
  #syncHoverable(): void {
    const attr = this.getAttribute('hoverable')
    // 布尔属性只看存在性：`hoverable="false"` 属性还在，[hoverable] 依旧命中，
    // 表现为「写了 false 却还有底色」。这里把属性摘掉，prop 侧本就是 false。
    if (attr === 'false') {
      this.removeAttribute('hoverable')
      this.#autoHoverable = 'author'
      return
    }
    // 作者写过就听作者的（含无交互语义也想要底色的场景）
    if (this.#autoHoverable === 'author') return
    const want = !!this.value || this.link || !!this.href
    if (want) {
      if (attr === null) {
        // 先落标记再改属性：属性变化触发的 watch 是批量跑在后面的，
        // 那时 `#autoHoverable` 必须已经是 'auto'，否则会被当成作者意图。
        this.#autoHoverable = 'auto'
        this.toggleAttribute('hoverable', true)
      }
      return
    }
    if (this.#autoHoverable === 'auto' && attr !== null) {
      this.toggleAttribute('hoverable', false)
      this.#autoHoverable = null
    }
  }
  @watch(['link', 'value', 'href'], { immediate: true })
  watchInteractive(): void {
    this.#syncHoverable()
  }
  /** 运行期改 `hoverable`（含写回 `"false"`）也走同一条归一化 */
  @watch('hoverable')
  watchHoverable(): void {
    const attr = this.getAttribute('hoverable')
    // 只在「本组件没在自动接管」时把属性视为作者显式意图
    if (this.#autoHoverable === null && attr !== null && attr !== 'false') this.#autoHoverable = 'author'
    this.#syncHoverable()
  }
  //////////////////////////////////// lifecycles
  constructor() {
    super()
    // 构造期快照：框架 init 会把 `hoverable="false"` 按布尔 prop 归一化掉属性，
    // 之后再读属性就分不清「作者写了 false」和「根本没写」。
    if (this.hasAttribute('hoverable')) this.#autoHoverable = 'author'
  }
  mounted(): void {
    // 首帧属性可能晚于 setup 生效：挂载后再对齐一次悬浮底色
    this.#syncHoverable()
    this.parentList = closest<List>(this, node => node instanceof List, 'parentComponent')!
    // 子项可能晚于列表的 slotChange/mounted 才被升级，反过来向父列表拉一次状态
    this.parentList?._syncItem(this)
  }

  render(): Template {
    return h`<div part="root" class="ce-list-item" 
    ${classes({
      [`ce-list-size-` + this.size]: true,
      "ce-list-link": !!this.value || this.link || !!this.href
    })}
    data-action="click"
    @click="${this.onClick}"
    ?disabled="${this.disabled}" 
    ?href="${this.href}" ?value="${this.value}" 
    ${ripples({ disabled: !this.ripple || this.disabled || this.loading, color: isString(this.ripple) ? this.ripple : undefined, refer: () => this })}
    ${tooltip({
      // 折叠后 content 被 CSS 隐藏，功能名只能靠气泡；显式 tooltip 原样透出。
      content: this.collapsed ? (this.tooltip || this.heading) : this.tooltip,
      placement: this.tooltipPlacement
    })}>
      <div class="ce-list-prepend" part="prepend" ${classes({ "is-empty": isEmpty(this.slots.prepend) })}>
        <slot name="prepend"></slot>
      </div>
      <div part="content" class="ce-list-content" ${classes({
      "is-center": this.center,
      "ce-list-line1": isEmpty(this.subheading) && isEmpty(this.slots.subheading)
    })}>
        <div class="ce-list-heading" part="heading">
          <slot></slot> ${this.heading}
        </div>
        <div class="ce-list-subheading" part="subheading">
          <slot name="subheading"></slot> ${ifTrue(!isBlank(this.subheading), () => h`<span>${this.subheading}</span>`, { enter: "fade", leave: "fade" })}
        </div>
        <!-- extra 容器必须**无条件渲染**：框架的 slots 映射只收「shadow 里已存在的
             <slot>」的分配结果（#updateSlotsAry 按 #slotsEl 的键分组），若把 <slot>
             包在依赖 slots.extra 的 ifTrue 里就死锁了（槽不存在 → 分配永远为空）。
             空态用响应式 is-empty 类隐藏（class 里的 slots 读取会随 slotchange 重算）。 -->
        <div class="ce-list-extra" part="extra" ${classes({ "is-empty": isEmpty(this.slots.extra) })}>
          <slot name="extra"></slot>
        </div>
      </div>
      <div part="append" class="ce-list-append"
        ${classes({
          'has-hover': !isEmpty(this.slots['append-hover']),
          'is-empty': isEmpty(this.slots.append) && isEmpty(this.slots['append-hover'])
        })}>
        <div class="ce-list-append-base" ${classes({ "is-empty": isEmpty(this.slots.append) })}>
          <slot name="append"></slot>
        </div>
        <!-- 与 extra 同理：<slot> 必须无条件渲染，框架的 slots 映射只认 shadow 里已存在的槽；
             空态靠 is-empty 隐藏，显隐规则见 style-item.scss 的 .has-hover -->
        <div class="ce-list-append-hover" part="append-hover"
          ${classes({ "is-empty": isEmpty(this.slots['append-hover']) })}>
          <slot name="append-hover"></slot>
        </div>
      </div>
    </div>
    ${html(APPEARANCE_LAYER)}
    `;
  }

  //////////////////////////////////// methods
  /**
   * 该事件是否命中 append-hover 区域。
   *
   * 点操作图标不应顺带选中 / 跳转整行，但**不能**在槽内容处 stopPropagation：
   * 框架的 `@click` 绑定走组件级事件分发（元素上没有原生监听），一旦在槽内容
   * 截断冒泡，使用者写在操作按钮上的回调就永远收不到事件。所以只在这里按
   * `composedPath()` 认领这段区域，由 `onClick` 与 `ce-list` 的选中逻辑各自跳过。
   *
   * `append`（常态位）不受影响：点计数徽标仍然选中该行。
   */
  isAppendHoverEvent(ev?: Event): boolean {
    if (!ev || typeof ev.composedPath !== 'function') return false
    return ev.composedPath().some(n => (n as Element)?.classList?.contains?.('ce-list-append-hover'))
  }
  /**
   * 列表项跳转：`href` 是文档承诺的能力，实现上补齐导航。
   * `#` 开头走页内锚点，其余按 `target` 打开（默认新窗口且不交出 opener）。
   * `disabled` 时不跳转；作为可选列表项（`selectable`）时仍由 ce-list 负责选中。
   */
  async onClick(ev?: Event) {
    // 行内操作区的点击只属于那几个按钮，不是「打开这一行」
    if (this.isAppendHoverEvent(ev)) return
    if (!this.href || this.disabled) return
    if (this.href.startsWith('#')) {
      // 只认页内锚点：`href="#"` 这类占位链接滚动到顶部（与 <a href="#"> 一致），
      // 不能直接拿 "#" 去 querySelector —— 那是非法选择器，会抛语法错误
      const id = this.href.slice(1)
      if (!id) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
      }
      return
    }
    window.open(this.href, this.target || '_blank', 'noopener,noreferrer')
  }
}
