/**
 * 轻量国际化层。
 *
 * 目标不是完整 i18n 方案，而是把组件内置文案收口到一处，让宿主可以覆盖：
 *   import { setLocale } from 'compelem-ui/locale'
 *   setLocale('en-US')
 *   setLocale('zh-CN', { 'form.required': '{label} 不能为空' })
 *
 * 约定：内置文案默认 zh-CN；未命中的 key 依次回退 zh-CN → key 本身。
 */

import { signal } from 'compelem'

export type LocaleName = 'zh-CN' | 'en-US' | (string & {})

export type LocaleMessages = Record<string, string>

const zhCN: LocaleMessages = {
  'actions.confirm': '确定',
  'actions.cancel': '取消',
  'actions.clear': '清空',
  'actions.close': '关闭',
  'tabs.scrollPrev': '向前滚动页签',
  'tabs.scrollNext': '向后滚动页签',
  'steps.label': '步骤',
  'steps.wait': '等待',
  'steps.process': '进行中',
  'steps.finish': '完成',
  'steps.error': '错误',
  'breadcrumb.label': '面包屑',
  'picker.loading': '加载中…',
  'picker.empty': '暂无匹配项',
  'upload.choose': '选择文件',
  'upload.dropTitle': '选择文件或拖拽到此处',
  'upload.dropHint': '点击选择文件，或将文件拖放到此区域',
  'upload.clearFiles': '清空文件',
  'upload.removeFile': '移除文件 {name}',
  'upload.progress': '上传进度',
  'upload.selected': '待上传',
  'upload.uploading': '上传中',
  'upload.success': '已上传',
  'upload.error': '上传失败',
  'upload.error.accept': '文件类型不受支持',
  'upload.error.size': '文件大小不能超过 {max} 字节',
  'upload.error.count': '文件数量不能超过 {max}',
  'upload.error.multiple': '只允许选择一个文件',
  'loader.loading': '加载中...',
  'pagination.label': '分页',
  'pagination.prev': '上一页',
  'pagination.next': '下一页',
  'pagination.page': '第 {page} 页',
  'pagination.jumpTo': '跳至',
  'pagination.pageUnit': '页',
  'pagination.total': '共 {total} 条',
  'pagination.perPage': '{size} 条/页',
  'form.required': '{label} 为必填项',
  'cardGrid.hideAll': '隐藏全部',
  'cardGrid.showAll': '显示全部',
  'commandPalette.placeholder': '输入以搜索...',
  'table.constraintMismatch': '输入内容与限制选项不符',
  'table.menu.paste': '粘贴',
  'table.menu.insertRow': '插入行',
  'table.menu.deleteRow': '删除行',
  'table.menu.blankRow': '空白行',
  'table.menu.clearContent': '清除内容',
  'table.menu.expandRow': '展开详情',
  'table.menu.checkRows': '选中数据',
  'table.menu.fillColumn': '整列填色',
  'table.menu.filterByCellValue': '按单元格值筛选',
  'table.menu.copyCells': '复制单元格',
  'table.menu.copyCellsAndHeader': '复制单元格及表头',
  'table.menu.select': '选择',
  'table.menu.selectRow': '整行',
  'table.menu.selectCol': '整列',
  'table.menu.selectAll': '整表',
  'text.expand': '展开',
  'text.collapse': '收起',
  'text.copy': '复制',
  'text.copied': '已复制',
  'img.preview': '预览图片',
  'img.close': '关闭预览',
  'img.zoomIn': '放大',
  'img.zoomOut': '缩小',
  'img.reset': '重置',
  'img.rotate': '旋转',
  'img.prev': '上一张',
  'img.next': '下一张',
  'result.403': '抱歉，你无权访问该页面',
  'result.404': '抱歉，你访问的页面不存在',
  'result.500': '抱歉，服务器出错了',
  'carousel.label': '轮播',
  'carousel.prev': '上一张',
  'carousel.next': '下一张',
  'carousel.goTo': '第 {index} 张',
  'carousel.slideLabel': '第 {index} 张，共 {total} 张',
  'carousel.dotsLabel': '选择幻灯片',
  'transfer.leftTitle': '待选择',
  'transfer.rightTitle': '已选择',
  'transfer.moveRight': '移至右侧',
  'transfer.moveLeft': '移至左侧',
  'transfer.search': '搜索',
  'transfer.selectAll': '全选',
  'transfer.empty': '暂无数据',
  'transfer.emptyFiltered': '无匹配项',
  'mentions.placeholder': '输入 @ 提及成员',
  'mentions.empty': '无匹配成员',
  'mentions.loading': '加载中…'
}

const enUS: LocaleMessages = {
  'actions.confirm': 'OK',
  'actions.cancel': 'Cancel',
  'actions.clear': 'Clear',
  'actions.close': 'Close',
  'tabs.scrollPrev': 'Scroll tabs backward',
  'tabs.scrollNext': 'Scroll tabs forward',
  'steps.label': 'Steps',
  'steps.wait': 'Waiting',
  'steps.process': 'In progress',
  'steps.finish': 'Completed',
  'steps.error': 'Error',
  'breadcrumb.label': 'Breadcrumb',
  'picker.loading': 'Loading...',
  'picker.empty': 'No matching items',
  'upload.choose': 'Choose files',
  'upload.dropTitle': 'Click or drag files here',
  'upload.dropHint': 'Click to browse, or drag and drop files into this area',
  'upload.clearFiles': 'Clear files',
  'upload.removeFile': 'Remove file {name}',
  'upload.progress': 'Upload progress',
  'upload.selected': 'Ready to upload',
  'upload.uploading': 'Uploading',
  'upload.success': 'Uploaded',
  'upload.error': 'Upload failed',
  'upload.error.accept': 'This file type is not accepted',
  'upload.error.size': 'File size cannot exceed {max} bytes',
  'upload.error.count': 'File count cannot exceed {max}',
  'upload.error.multiple': 'Only one file can be selected',
  'loader.loading': 'Loading...',
  'pagination.label': 'Pagination',
  'pagination.prev': 'Previous page',
  'pagination.next': 'Next page',
  'pagination.page': 'Page {page}',
  'pagination.jumpTo': 'Go to',
  'pagination.pageUnit': '',
  'pagination.total': 'Total {total}',
  'pagination.perPage': '{size} / page',
  'form.required': '{label} is required.',
  'cardGrid.hideAll': 'Hide all',
  'cardGrid.showAll': 'Show all',
  'commandPalette.placeholder': 'Type to search...',
  'table.constraintMismatch': 'The input does not match the allowed options',
  'table.menu.paste': 'Paste',
  'table.menu.insertRow': 'Insert row',
  'table.menu.deleteRow': 'Delete row',
  'table.menu.blankRow': 'Blank row',
  'table.menu.clearContent': 'Clear content',
  'table.menu.expandRow': 'Expand details',
  'table.menu.checkRows': 'Select rows',
  'table.menu.fillColumn': 'Fill column color',
  'table.menu.filterByCellValue': 'Filter by cell value',
  'table.menu.copyCells': 'Copy cells',
  'table.menu.copyCellsAndHeader': 'Copy cells with header',
  'table.menu.select': 'Select',
  'table.menu.selectRow': 'Row',
  'table.menu.selectCol': 'Column',
  'table.menu.selectAll': 'All',
  'text.expand': 'Expand',
  'text.collapse': 'Collapse',
  'text.copy': 'Copy',
  'text.copied': 'Copied',
  'img.preview': 'Preview image',
  'img.close': 'Close preview',
  'img.zoomIn': 'Zoom in',
  'img.zoomOut': 'Zoom out',
  'img.reset': 'Reset',
  'img.rotate': 'Rotate',
  'img.prev': 'Previous image',
  'img.next': 'Next image',
  'result.403': 'Sorry, you are not authorized to access this page.',
  'result.404': 'Sorry, the page you visited does not exist.',
  'result.500': 'Sorry, something went wrong on the server.',
  'carousel.label': 'Carousel',
  'carousel.prev': 'Previous slide',
  'carousel.next': 'Next slide',
  'carousel.goTo': 'Go to slide {index}',
  'carousel.slideLabel': 'Slide {index} of {total}',
  'carousel.dotsLabel': 'Choose a slide',
  'transfer.leftTitle': 'Available',
  'transfer.rightTitle': 'Selected',
  'transfer.moveRight': 'Move to selected',
  'transfer.moveLeft': 'Move to available',
  'transfer.search': 'Search',
  'transfer.selectAll': 'Select all',
  'transfer.empty': 'No data',
  'transfer.emptyFiltered': 'No matching items',
  'mentions.placeholder': 'Type @ to mention someone',
  'mentions.empty': 'No matching members',
  'mentions.loading': 'Loading…'
}

const builtin: Record<string, LocaleMessages> = {
  'zh-CN': zhCN,
  'en-US': enUS
}

let currentLocale: LocaleName = 'zh-CN'
const customMessages: Record<string, LocaleMessages> = {}

/**
 * 语言版本信号：setLocale 自增，t() 读取以建立响应式依赖。
 *
 * locale 是模块级状态，模板里直接调用 t() 本身不会建立依赖，切换语言后
 * 已挂载组件不会重渲染（文案停在旧语言）。用 signal 串起「写 → 读」，
 * 渲染 effect 会在 setLocale 后自动重跑。
 */
const localeVersion = signal(0)

/**
 * 设置当前语言，并可覆盖该语言的文案。
 * @param locale 语言标识，内置 zh-CN / en-US；其他标识可用 overrides 补齐
 * @param overrides 覆盖或补充的文案（扁平 key）
 */
export function setLocale(locale: LocaleName, overrides?: LocaleMessages): void {
  currentLocale = locale
  if (overrides) {
    customMessages[locale] = { ...(customMessages[locale] ?? {}), ...overrides }
  }
  localeVersion.value++
}

export function getLocale(): LocaleName {
  // 读一次版本信号，让在 effect 中调用 getLocale 的组件也随语言切换更新
  localeVersion.value
  return currentLocale
}

/**
 * 读取文案并做 {param} 插值。
 */
export function t(key: string, params?: Record<string, string | number>): string {
  // 建立响应式依赖：setLocale 后读 t() 的模板自动重渲染
  localeVersion.value
  const message = customMessages[currentLocale]?.[key]
    ?? builtin[currentLocale]?.[key]
    ?? zhCN[key]
    ?? key
  if (!params) return message
  return message.replace(/\{(\w+)\}/g, (match, name) =>
    name in params ? String(params[name]) : match
  )
}

/** 便捷方法：取当前语言下的完整文案表（含覆盖），主要用于调试。 */
export function getMessages(locale: LocaleName = currentLocale): LocaleMessages {
  return { ...zhCN, ...builtin[locale], ...customMessages[locale] }
}
