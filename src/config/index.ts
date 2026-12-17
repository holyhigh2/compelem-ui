import { createContextKey } from 'compelem'

/**
 * 组件配置上下文。
 *
 * `ce-config-provider` 通过 `provide(CONFIG_KEY, ...)` 下发；组件/应用侧用
 * `inject(CONFIG_KEY, fallback)` 读取。值放在 signal 中，provide 更新会触发读取方重渲染。
 */

export interface ConfigContext {
  /** 语言标识，如 zh-CN / en-US */
  locale?: string
  /** 默认控件尺寸 xs/sm/md/lg/xl */
  size?: string
  /** 默认密度档位 compact/default/loose（未显式设置 density 的组件继承） */
  density?: string
  /** 默认禁用状态 */
  disabled?: boolean
  /** 主题标识，写入宿主 data-theme 供 CSS 选择 */
  theme?: string
}

/** 上下文键：Symbol，避开字符串撞名；值类型在 inject 的 fallback 处推导 */
export const CONFIG_KEY = createContextKey('compelem-ui.config')

export const EMPTY_CONFIG: ConfigContext = {}
