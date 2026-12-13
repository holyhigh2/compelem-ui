import { eventOrigin } from "compelem";

const FOCUSABLE = 'a[href],area[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),iframe,[contenteditable]:not([contenteditable="false"]),[tabindex]:not([tabindex="-1"])'

/**
 * 收集 root 内可聚焦元素，包含嵌套 shadow root 与 slot 投影内容。
 * 返回顺序即 DOM 顺序，重复节点去重。
 */
export function focusableWithin(root: Node): HTMLElement[] {
  const found: HTMLElement[] = []
  const seen = new Set<Node>()
  const visit = (node: Node) => {
    if (seen.has(node)) return
    seen.add(node)
    if (node.nodeType === 1) {
      const el = node as HTMLElement
      if (el.matches?.(FOCUSABLE) && el.getAttribute('aria-disabled') !== 'true' && el.tabIndex !== -1) {
        found.push(el)
      }
      const slot = el as HTMLSlotElement
      if (slot.assignedElements) {
        for (const assigned of slot.assignedElements({ flatten: true })) visit(assigned)
      }
      if (el.shadowRoot) {
        for (const child of Array.from(el.shadowRoot.childNodes)) visit(child)
      }
    }
    for (const child of Array.from(node.childNodes)) visit(child)
  }
  visit(root)
  return found
}

/**
 * 把 root 变为焦点循环容器：Tab / Shift+Tab 在首尾之间回绕。
 * 安装时把焦点移到首个可聚焦元素（没有则 root 自身），返回释放函数。
 */
export function trapFocus(root: HTMLElement): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return
    const items = focusableWithin(root)
    if (!items.length) {
      e.preventDefault()
      root.focus?.({ preventScroll: true })
      return
    }
    const origin = eventOrigin(e)
    const active = origin instanceof HTMLElement ? origin : undefined
    const index = active ? items.indexOf(active) : -1
    if (e.shiftKey && index <= 0) {
      e.preventDefault()
      items[items.length - 1].focus({ preventScroll: true })
    } else if (!e.shiftKey && (index === items.length - 1 || index === -1)) {
      e.preventDefault()
      items[0].focus({ preventScroll: true })
    }
  }
  root.addEventListener('keydown', onKeyDown, true)
  const initial = focusableWithin(root)[0] ?? root
  initial.focus?.({ preventScroll: true })
  return () => root.removeEventListener('keydown', onKeyDown, true)
}
