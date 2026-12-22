import { h } from "compelem";
import { registerIcon } from "../registry";

/**
 * 线性描边的关闭图标：与 Calendar 等线性图标同族，专用于输入框内的清除按钮。
 * 全局 Close 是实心粗笔画（弹窗、标签等场景仍在使用），在输入框里与细线日历图标并排时视觉过重，不要混用。
 */
export const CloseLine = registerIcon("CloseLine", () => h`<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5 5l14 14M19 5L5 19"/></svg>`)
