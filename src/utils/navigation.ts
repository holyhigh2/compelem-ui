/**
 * 使用宿主应用安装的 compelem-router 进行路由跳转。
 *
 * 路由是可选依赖：未安装、尚未初始化或跳转失败时不影响调用方，
 * 也不改变浏览器当前地址。真实跳转失败会输出与 ce-card 一致的诊断信息。
 *
 * @param target compelem-router 接受的路由地址
 * @returns 已成功调用 router.push（包括路由自身取消）时为 true，否则为 false
 */
export async function navigateTo(target: string): Promise<boolean> {
  let router: { push?: (target: string) => unknown } | undefined

  try {
    const lib = await import('compelem-router'!)
    router = lib.useRouter?.()
  } catch {
    return false
  }

  if (!router || typeof router.push !== 'function') return false

  try {
    await router.push(target)
    return true
  } catch (error) {
    console.error(`compelem-router navigation failed for '${target}':`, error)
    return false
  }
}
