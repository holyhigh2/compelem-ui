/**
 * 可选的宿主导航能力（路由解耦点）。
 *
 * compelem-ui 不 import 任何路由库，只读取宿主注册到全局注册表的导航器：
 * 未注册时 navigateTo 静默返回 false —— 不改变当前地址、不抛异常、不产生构建期依赖。
 *
 * 注册方式（任选其一，只需一次）：
 * 1. 路由库在自身初始化流程里写入 globalThis[Symbol.for('compelem.navigation')]；
 * 2. 宿主应用调用 setNavigator(() => router)。
 */

/** 导航器契约：只要求实现 push(target)。 */
export interface Navigator {
    push(target: string): unknown
}

/** 导航器来源：实例、同步工厂或异步工厂。 */
export type NavigatorSource =
    | Navigator
    | (() => Navigator | null | undefined)
    | (() => Promise<Navigator | null | undefined>)

/**
 * 生态约定：导航注册表键。
 *
 * 取 Symbol.for 保证同一 realm 内跨包（含多副本）指向同一个键，
 * 使 compelem-ui 与路由库无需互相 import 即可完成对接。
 */
export const NAVIGATION_KEY = Symbol.for('compelem.navigation')

function host(): Record<PropertyKey, unknown> {
    return globalThis as unknown as Record<PropertyKey, unknown>
}

/**
 * 注册/注销全局导航器。
 * @param source 导航器实例、工厂函数，或 null（注销）
 */
export function setNavigator(source: NavigatorSource | null): void {
    if (source) host()[NAVIGATION_KEY] = source
    else delete host()[NAVIGATION_KEY]
}

/** 读取当前注册的导航器来源（调试/诊断用）。 */
export function getNavigatorSource(): NavigatorSource | undefined {
    return host()[NAVIGATION_KEY] as NavigatorSource | undefined
}

async function resolveNavigator(): Promise<Navigator | undefined> {
    const source = getNavigatorSource()
    if (!source) return undefined
    const resolved = typeof source === 'function' ? await (source as () => unknown)() : source
    return (resolved as Navigator | null | undefined) ?? undefined
}

/**
 * 通过宿主注册的导航器跳转。
 *
 * 未注册、导航器无效或跳转失败时返回 false（失败会输出与组件一致的诊断信息）。
 * @param target 导航地址
 * @returns 已成功调用 navigator.push 时为 true
 */
export async function navigateTo(target: string): Promise<boolean> {
    let navigator: Navigator | undefined

    try {
        navigator = await resolveNavigator()
    } catch {
        return false
    }

    if (!navigator || typeof navigator.push !== 'function') return false

    try {
        await navigator.push(target)
        return true
    } catch (error) {
        console.error(`[compelem-ui] navigation failed for '${target}':`, error)
        return false
    }
}
