import { CompElem, h, prop, tag, Template, watch } from 'compelem'
import { CONFIG_KEY, ConfigContext } from '../../config'
import { LocaleName, setLocale } from '../../locale'

/**
 * 全局配置提供者。
 *
 * 通过 `provide/inject` 向子孙组件下发 locale / size / disabled / theme：
 * - 必须位于应用（或子树）之上，且要在子组件首次渲染前挂载；
 * - locale 同时写入组件的全局语言（组件的 t() 读的是全局 locale），
 *   因此语言切换会触发所有已挂载组件重渲染；
 * - size / disabled 作为外观层的初始默认值，仅在组件自身未显式设置时生效；
 * - theme 写到宿主 `data-theme`，供 CSS 做主题选择。
 *
 * @slots
 *  default() 子树内容
 */
@tag('ce-config-provider')
export class ConfigProvider extends CompElem {
  //////////////////////////////////// props
  /** 语言标识，如 zh-CN / en-US */
  @prop({ type: String }) locale!: string
  /** 默认控件尺寸 xs/sm/md/lg/xl */
  @prop({ type: String }) size!: string
  /** 默认密度档位 compact/default/loose；作为子树内未显式设置 density 组件的默认值 */
  @prop({ type: String }) density!: string
  /** 默认禁用状态 */
  @prop({ type: Boolean }) disabled = false
  /** 主题标识，写入宿主 data-theme */
  @prop({ type: String }) theme!: string

  /////////////////////////////////// lifecycle
  propsReady() {
    this.__provide()
  }

  @watch(['locale', 'size', 'density', 'disabled', 'theme'])
  __watchConfig() {
    this.__provide()
  }

  /////////////////////////////////// methods
  __provide() {
    const ctx: ConfigContext = {}
    if (this.locale) ctx.locale = this.locale
    if (this.size) ctx.size = this.size
    if (this.density) ctx.density = this.density
    if (this.theme) ctx.theme = this.theme
    if (this.disabled) ctx.disabled = true
    this.provide(CONFIG_KEY, ctx)

    // 语言是组件库的全局状态（t() 直接读取），提供者负责写入
    if (this.locale) setLocale(this.locale as LocaleName)

    if (this.theme) this.setAttribute('data-theme', this.theme)
    else this.removeAttribute('data-theme')
  }

  render(): Template {
    return h`<slot></slot>`
  }
}
