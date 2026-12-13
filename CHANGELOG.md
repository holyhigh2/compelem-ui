# Changelog

本文件记录对外可见的变更。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added

- 设计规则 v2（`docs/design-rules.md`）：新增 14/16px 根字号密度契约、语义字号角色（`--ce-text-*`）、与 Tailwind 对齐的数字间距刻度（`--ce-space-*`）、动效/焦点/状态层 token（`--ce-motion-*` / `--ce-focus-ring-*` / `--ce-state-*`）与扁平表面层级规则；全部为增量 token，16px 根字号下现有视觉不变。
- `compelem-ui/resolver` 入口（`dist/resolver.es.js`）：`resolveTag()` / `collectTags()` / `createImportScript()` 与 Vite 插件 `compelemUi()`，把 HTML 入口里用到的 `ce-*` 标签翻译成自注册子路径 `import`。
- `ce-text` 正文组件：`size`（xs–xl）/ `color` / `lines`（1 为单行省略，>1 为多行 `-webkit-line-clamp`）/ `expandable`（仅在真的溢出时出现）/ `copyable`（剪贴板 + `execCommand` 降级），事件 `copy` / `expand` / `collapse`。
- `ce-descriptions` / `ce-descriptions-item` 详情描述列表：`column`（默认 3，窄屏自动单列）/ `bordered` / `size`（sm–lg）/ `colon` / `label-width` / `label-align`（left / right），子项 `label` + `span` 跨列；父级在 `slotChange` 与落盘后把风格下推给子项。
- `ce-result` 结果页：`status`（info / success / warning / error / 403 / 404 / 500）、`title` / `sub-title`，插槽 `default` / `extra` / `icon`；403/404/500 自动渲染状态码与内置文案（语言包 `result.*`）。
- `ce-stack` 堆叠容器：`direction` / `size`（xs–xl，映射 `--ce-spacing-*`）/ `wrap` / `align` / `justify`，间距可用 `--ce-stack-gap` 单点覆盖；与 `ce-spacer` 的分工写在组件注释里（spacer 撑满剩余空间，stack 负责排布与 gap）。
- `ce-img` 预览能力：`preview` / `preview-src`，全屏预览层支持缩放、旋转、重置、Esc 与遮罩关闭，打开期间锁页面滚动、关闭后归还焦点；事件 `preview` / `close`。
- `ce-img` 分组预览：`preview-group` 让同一根节点（document 或最近的 shadow root）内同名分组的图像共用一个预览序列——浮层补上一张 / 下一张按钮与 `1 / 3` 页码，←/→ 同样可切换（首尾循环），换图时重置缩放与旋转；`preview` 事件载荷扩为 `{ src, index, total }`，切换时也会触发。
- 内置图标新增 `ZoomIn` / `ZoomOut` / `Rotate`（1.5 描边，与 `Enlarge` / `Reduce` / `Shrink` 同一套线条口径），供预览浮层工具栏使用；`ce-img` 浮层的 5 个操作按钮（放大 / 缩小 / 旋转 / 重置 / 关闭）与上下一张统一改为 `ce-icon` 图标。
- 语言包新增 `text.*` / `img.*` 文案键（中英）。
- 内部候选面板内核 `PickerPanel`（`src/components/picker/picker-panel/`）：统一行模型（组头 / 选项）、索引收敛、键盘矩阵、虚拟化窗口与 `aria-activedescendant` id 约定；配套 `rows.ts`（`toPickerRows` / `filterPickerRows`，空组自动消失）、`move.ts`（`moveIndex`，循环移动并跳过禁用项）与 `position.ts`（`computePopupRect` 视口定位与上下翻转）。不做自定义元素，模板由宿主内联书写。设计说明见 `docs/picker-panel.md`。
- `ce-cascader` 新增 `max-rows`（默认 6）：每列的可见行数上限，行高由字号与内边距推导，超出后列内滚动；`max-rows <= 0` 不按行数限制，此时只由 `max-height`（视口兜底）约束。一级数据再多面板也不会被撑高。

### Changed

- 主色由 Material Blue 800（`#1565C0`）调整为 blue-600（`#2563EB`）：更亮更鲜，白字对比度 5.75 → 5.17:1 仍达 AA；`--ce-color-primary-fg` 同步改用 blue-700（白底 6.70:1），暗色主题实心主色前景保持白字。
- 控件边框新增中间档 `--ce-color-border-control`（亮色 gray-450，白底 3.09:1；暗色沿用 gray-500）：未选框 / 单选框 / 描边按钮从 gray-500（4.83:1）降到该档，仍满足 WCAG 1.4.11 的 3:1，消除与输入框（gray-300，1.47:1）并排时只有复选框发黑的割裂。
- 构建与测试链升级：Vite 8、Vitest 5、TypeScript 7、vite-plugin-dts 5、jsdom 31；Vitest 侧新增 `legacyDecoratorsInTests` 插件（Oxc 只按 tsconfig `include` 降级装饰器，测试文件需要单独处理）。
- `ce-img/style.scss` 移除复制自 Icon 的两份无引用 `@keyframes icon-spin`。
- `ce-select` 候选面板改为**内联 listbox**：移除 `ce-overlay` + `ce-list-picker` 骨架，面板改由共用内核渲染并虚拟化，`aria-activedescendant` 与 `aria-controls` 现在可被读屏解析；补上此前完全缺失的键盘导航（上下 / 首尾 / 翻页 / 回车 / Esc）。**破坏性变更**：`data` 传对象时的分组从横向分栏改为**纵向组头**（组头不可选、不参与键盘遍历），`data` 的 prop 类型放宽为 `Array | Object`。
- `ce-mentions` 候选面板改为**内联 listbox**：面板从 `Overlay` 浮层搬进宿主 shadow，选项由 `button[role=option]` 改为不可聚焦的 `div[role=option]`，`aria-activedescendant` 恢复可解析；键盘（上下 / 首尾 / 翻页 / 回车 / Esc / Tab）与索引逻辑统一由内部内核 `PickerPanel` 承担。面板用 `position: fixed` + 视口计算定位（空间不足自动翻到上方），因此不会被 `overflow: hidden` 的父容器裁切。**破坏性变更**：面板不再渲染在 `ce-overlay` 内部，依赖该 DOM 结构的选择器与 `part="panel"` 的父级链路需要调整。
- `ce-cascader` 面板改为**内联多列**：移除 `ce-overlay`，面板留在宿主 shadow 内并用 `position: fixed` 定位，`aria-controls` / `aria-activedescendant` 现在可解析（展开时即把光标落在已选节点上）；每列仍是独立 `role=listbox`，列区高度由行数上限（`max-rows`，默认 6 行 ≈ 187px，原先是 30vh）与视口兜底（`--ce-cascader-list-max`）共同约束并各自滚动，面板宽度跟随触发框（多列时按内容增长）。键盘新增/统一了方向键换列、循环移动与禁用项跳过。**破坏性变更**：面板不再位于 `ce-overlay` 内，`cascader/panel.scss` 由全局样式改为 shadow 内样式，依赖 `.ce-overlay` 祖先或全局 `.ce-cascader-*` 选择器的外部样式需要调整。
- `ce-combobox` 候选面板改为**内联 listbox**：移除 `ce-overlay` 与自绘选项，面板由共用内核 `PickerPanel` 渲染（行模型 + 虚拟化），`position: fixed` 定位；补上此前完全缺失的 `role=combobox` / `aria-controls` / `aria-activedescendant`，键盘新增 Home/End/PageUp/PageDown。**行为变化**：展开时即高亮当前值所在项（无值时落首项），此前展开无高亮、必须按方向键才有。**破坏性变更**：面板不再位于 `ce-overlay` 内，`.ce-combobox-panel` 的类名改为 `.ce-picker-panel .ce-combobox-panel`，依赖旧内联样式或 `.ce-overlay` 祖先的选择器需要调整。
- `ce-command-palette` 的项导航改为共用 `moveIndex`：上下移动**循环**（此前到边界停住），并跳过 `disabled` / `aria-disabled="true"` 的项；容器自动补 `role=listbox` 与 `aria-activedescendant`，项补 `role=option` / `aria-selected`（已有 `role` 的不覆盖）。**行为变化**：搜索后被隐藏（`hidden` / `display:none` / `aria-hidden`）的项不再参与导航，此前会落到看不见的项上。
- `ce-timeline` 连接线由 2px 收为 1px（`--ce-timeline-tail-width` 改用 `--ce-border-sm`）：圆点只有 12px，2px 的线在视觉上与圆点抢分量、整条轴显得粗。对比度改由颜色承担，`--ce-timeline-tail-color` 由 gray-400 提到 gray-500（暗色主题同步由 gray-600 提到 gray-500），细而不糊。

### Removed

- **破坏性变更**：移除 `ce-accordion` / `ce-accordion-item`。二者只是把可折叠的 `ce-panel` 纵向堆叠（`ce-accordion` 仅有一个 `gap`），既不共享展开状态也无法用 `value` 受控，实际并不具备手风琴语义；等价能力早已由 `ce-panel-group`（默认手风琴模式，另有 `multiple` / `mandatory` / `max` / `inset` / `popout` / `stagger`）+ `ce-panel` 提供。已同步移除 `src/index.ts` 的导出、`HTMLElementTagNameMap` 中的两个标签映射与 `appearance.scss` 里对应的圆角分组。迁移：`<ce-accordion gap="8">` → `<ce-panel-group gap="8">`，`<ce-accordion-item header="标题">` → `<ce-panel title="标题" value="自定义值">`。
- **破坏性变更**：移除 `ce-nav`。滑块 / 下划线 / 卡片外观与插槽激活逻辑已内联进 `ce-tabs`（内部样式 `tabs/nav-strip.scss`，只保留 tab / underlined / card 三种外观），并同步删除 `src/index.ts` 导出、`ce-nav` 标签映射与 `appearance.scss` 圆角分组。迁移：页签用 `ce-tabs`；侧边 / 层级导航用 `ce-menu`（`ce-navbar` 已改为复用 `ce-menu`）；原 Nav 的自由插槽导航条暂无等价公开组件。

### Fixed

- `ce-menu` 横排导航的子菜单层级错位：展开位置此前只按 `vertical` 判断，横排时三级及更深的子菜单会一路叠在二级菜单下方（越深越往下堆，横向导航基本没法用）。现在只有一级子菜单是「落在栏目正下方」的下拉，更深层一律贴父项右侧展开。
- `ce-menu` 横排（inline）菜单悬浮展开后收不回去：`mouseleave` 只清掉了展开计时器，指针离开整个菜单后子层仍留在页面上。现在指针离开菜单（子层是菜单的后代，移进子层不会触发 `mouseleave`）即收起全部子层；导航类选择后同样收起，勾选项保持展开以便连续多选。
- `ce-menu` `submenu-trigger="hover"` 时点击带子菜单的父项毫无反应（触屏没有 hover 就无从展开）：现在点击父项同样展开子菜单，已展开时不反向收起。
- `ce-menu-item`（插槽写法的数据声明元素）的隐藏样式会把整页干掉：`item.scss` 原先写 `:host { display: none }`，而 HOST 域样式由框架注入**父组件**的 shadow root——同一张表里的 `:host` 命中的是父组件宿主，页面组件自己被 `display:none` 隐藏，表现为整页空白。现统一改成本库 HOST 域的既有口径：直接写标签选择器 `ce-menu-item { display: none }`。
- `ce-year-month-panel` 在窄容器下最后一列年份被裁切并出现横向溢出：年份单元格由 `aspect-ratio + height:inherit` 反推出的固定 60px 宽改为跟随 4 列 `minmax(0,1fr)` 网格自适应，圆形直径按轨道宽度收缩并以行高为上限；面板宿主补 `max-width:100% / min-width:0`，年份区（260px 内在宽度）与月份区（160px 内在宽度）允许按比例收缩，不再顶出容器。年份/月份区的 hover 高亮也从单元格移到方形项上，避免自适应列宽下背景变成椭圆。
- `ce-tree` 取消单个勾选会连带清空已勾选项：UI 路径（`onCheck`）把「当前全部已勾选键 + 被点节点」整包交给 `#setCheckedKeys(keys, false)`，`checked=false` 对整包生效，于是先勾父节点再取消一个叶子时，同分支的兄弟叶子也一起掉选。现在只翻转被点的这一项，子孙扩散、祖先解链与半选重算仍由 `#applyToggle` / `#reconcileCheckedKeys` 完成：取消叶子后兄弟叶子保持勾选、祖先转半选。
- `ce-drawer` 页脚动作条的按钮间距：`.ce-drawer-foot` 此前是 `block + text-align:right`，两个按钮之间的缝完全来自标记里的空白文本节点（压缩成一行就贴在一起）；间距还另由 `slot[name="footer"]::slotted(ce-button) { margin-left: .5rem }` 提供一份。现改为与 `ce-card` 的 `footer` 同一口径：`flex + gap:8px + flex-end`，并移除那条 `::slotted` 外边距，避免两份间距叠加成 16px。新增 `--ce-drawer-foot-gap` / `--ce-drawer-foot-justify` 覆盖点。
- `ce-card` 的 `actions` 插槽文档：明确「直接把按钮放进插槽」，宿主 `<footer>` 已提供 `flex` 与 8px `gap`；再包一层 `<div slot="actions">` 会让 gap 落在该 div 与不存在的兄弟之间，按钮反而紧贴。
- `ce-list-item` 的悬浮底色此前只有显式写 `hoverable` 才有：`link` 的文档承诺「会开启悬浮效果」但实现只加了 `ce-list-link` 类（全仓无该类规则），`selectable` 列表的项、`value` 项 hover 时同样没有任何反馈。现在 `value` / `link` / `href` 任一存在即自动给宿主加 `hoverable`，由 `appearance.scss` 的 `[appearance="pale"][hoverable]:hover::part(__overlay)` 出底色；作者显式书写的 `hoverable` 优先。
- 布尔属性的显式假值：`hoverable="false"` 此前属性仍留在宿主上（布尔 prop 只看存在性），`[hoverable]` 照样命中、`hoverable="false"` 等于没写。`ce-list-item` 现在把这种写法归一化成「无属性」，运行期写回同样生效。
- `src/components/form/input/style.scss` 中非法的 `::slotted(...::part(...))` 规则（`::part` 不能进 `::slotted`），Vite 8 默认 lightningcss 压缩后会直接构建失败。
- `ce-select` 没有键盘导航：上下方向键、Home/End、PageUp/PageDown、Enter、Esc 此前全部无效。
- `ce-mentions` 的 `aria-activedescendant` 指向的选项此前位于另一个 shadow 树，读屏无法解析当前高亮项；面板内联后恢复。
- `ce-cascader` 的 `aria-activedescendant` 同样跨树失效，展开后读屏无法获知当前项；内联后打开即指向已选节点，方向键实时更新，且光标不再在到达列边界时卡住。
- `ce-list-picker` 选项的 hover / 选中背景与右侧滚动条重叠（历史多次修复仍复发）。这次定位到三个叠加的根因并逐层修掉：① 轨道底衬是 `.ce-scroller-scroll-bar::after`，`is-track-hide` 只清了 `background-color`，伪元素照旧绘制，于是**没有滚动内容时右侧也常驻一条 10px 淡灰竖条**；② 行宽扣减依赖 `showTrack` 状态，而它由 `scrollchange(maxY>0)` 回写，该事件只在首帧（pillar 尚未撑高、maxY 恒为 0）发一次，状态永久卡在 `false`；③ 内容总高 `sHeight` 的赋值挂在 `if (!this.container) return` 之后，mounted 阶段查询还是 `null`，导致长列表的 `sHeight` 永远停在 `rowHeight*3` 兜底值 → 滑块高度为 0、`onWheel` 被 `thumbVHeight < 1` 直接挡掉。现在：`is-track-hide` 连同伪元素一起隐藏；`showTrack` 改为「内容总高 > 视口高」的派生值；行宽只由 `--ce-list-picker-scroll-size` 驱动（不再内联写 width）；`sHeight` 在 `onListReady`（container 必然就绪）里按真实行数重算。
- `ce-select` / `ce-combobox` / `ce-mentions` 三个锚定下拉互通了同一套打开语义：展开即把高亮落在当前值所在项（`ce-select` 此前固定落首项，键盘选中当前值要按很多下↓）；无值时落首个可选项，选中项被禁用时同样退到首个可选项。
- `ce-cascader` 面板被 `overflow: hidden` 的祖先裁切（文档示例块、卡片、表格滚动区），`max-height` 也把多列整体压扁；改为列区独立滚动上限后恢复正常。
- `ce-cascader` 列高按行数收敛后，键盘光标会跑到被裁掉的区域：方向键移动、展开新列、打开面板与清空搜索时，改为用 rect 把当前项滚进列的可视区。
- `ce-combobox` 面板完全没有 ARIA：输入框没有 `role=combobox` / `aria-expanded` / `aria-activedescendant`，读屏无法感知候选与当前项；面板内联后补齐，且选项从 `div` 变为不可聚焦的 `role=option`。
- `ce-command-palette` 在搜索过滤后，方向键会在已被隐藏的项之间移动（高亮跑到看不见的元素上）；现在只遍历可见项。
- `ce-dropdown` 的「搜索过滤」示例输入关键字后列表完全不过滤（v0.4.0 起回归）：`Overlay` 把面板搬进 body 下的单例容器后，面板离开了宿主的 shadow 树，模板上 `@input` 的委托监听再也收不到事件。修法是框架侧新增委托第二锚点（`CompElem.setPortalRoot` / `portalRoot`），`Overlay._append` 在搬移后按「已离开宿主 view 树」把锚点设到自己的 `renderRoot` 上——组件侧不需要重绑，`Dropdown` 的搜索框回到模板 `@input` 写法，此前的重试绑定与箭头函数绕行一并删除。**该能力要求 compelem 侧带 `setPortalRoot` 的版本**（直接调用，不做旧版降级）。
- **`model: true` 的 prop 漏声明 `update:<prop>`，双向绑定静默失效**（`ce-field` / `ce-form` / `ce-form-item` / `ce-input-date-range` / `ce-input-number-range` / `ce-input-time-range` / `ce-pagination` / `ce-table`）：`writeModelProp` 先问 `hasEmitListener('update:<prop>')`，而父端 `@update:<prop>` 只有 `matchEmit` 通过才会登记——漏声明时父端绑定根本注册不上，值只落在子组件本地，父端 `.value=${…}` 永远收不到回写（文档站 `ce-input-time-range` 的示例即受此影响）。现补齐 8 个组件的 `@emits`，并新增编译器诊断 `E-MODEL-UPDATE-MISSING` 阻断同类漏写。

## [0.2.0] - 2026-11-24

### Added

- 测试基建 `test/helpers.ts`（`flush` / `nextFrame` 帧等待），6 个慢速测试文件不再依赖固定 `setTimeout`；新增 toast、表格统计函数用例（36 文件 / 264 用例）。
- `npm run gen` / `npm run check` 统一脚本；`prepublishOnly` 串联 typecheck、测试、生成物与契约检查、构建及产物校验。
- `compelem-ui/index.css` 正式对外导出：消费方可通过 `import 'compelem-ui/index.css'` 引入设计令牌、reset 与基础样式。
- `compelem-ui/icons` 图标入口（`dist/icons.es.js`），替代原先直接指向 `.ts` 源码的路径。
- `scripts/gen.mjs exports`：`exports` 由 `src/entries` 生成，并提供 `--check` 校验模式（`node scripts/gen.mjs exports --check`）。
- `scripts/verify-package.mjs`：发布前校验导出目标存在、无 `.ts` 源码泄漏、`.d.ts` 无重复 `export *`（`npm run verify:pkg`）。
- `package.json` 新增 `sideEffects` 声明：根入口 `import { Button } from 'compelem-ui'` 在 Vite / Rollup / esbuild 下实测可裁到约 48 KB raw / 12 KB gzip，子路径入口的自注册行为保持不变。
- **`ce-menu` 可选的 DSH 风格能力**（全部默认关闭，旧用法像素不变）：
  - `header` 插槽（根层置顶，配合 `maxHeight` 滚动时不随列表滚走）；
  - item `description` 双行项（纯文本第二行）；
  - item `section` 分组标题行（不可交互、`role=presentation`，几何走 `--menu-section-font-size` / `--menu-section-line-height` / `--menu-section-color` / `--menu-section-py` / `--menu-section-px` / `--menu-section-min-height`）；
  - `radioStyle="check"`、`checkPosition="end"`、`checkIcon`（radio 用勾选图标、选中标记列可放行尾、可换图标）；
  - `inline` 内联排版（宿主 `position:relative`，无需浮层定位）；
  - 主题/几何变量：`--menu-backdrop-filter`、`--menu-row-line-height`、`--menu-row-min-height`、`--menu-label-gap`、`--menu-desc-font-size`、`--menu-desc-line-height`、`--menu-desc-white-space`（默认 `nowrap`，设为 `normal` 时 description 按 label 列宽换行）、`--menu-check-col`（设为 0 时行尾勾选标记覆盖显示、不占列宽）、`--menu-icon-col`、`--menu-icon-cell-padding`、`--menu-icon-cell-justify`、`--menu-label-cell-px`、`--menu-divider-margin`、`--menu-divider-width`、`--menu-divider-inset`、`--menu-divider-line-offset`、`--menu-scrollbar-width`、`--menu-overscroll`。

- **`ce-dropdown` 菜单面板能力**（对齐 DSH composer 弹层）：
  - `searchable` / `searchPlaceholder` / `emptyText`：面板顶部搜索头（走 `ce-menu` 的 `header`，随列表滚动时固定），按 `text`/`label` 不区分大小写过滤，无命中时显示禁用的 `emptyText` 占位项；打开时自动聚焦、清空上次的关键词，`select`/`hover` 的回查改用过滤后的原始下标。
  - `offset`：面板与触发元素之间的间距（px），按 `placement` 自动加在靠近触发元素的一侧（`top-*` 加下、其余加上）。
  - `menuVars`：以对象透传 `--menu-*` CSS 变量到内部 `ce-menu`。Overlay 会把菜单搬进自己的 shadow 树，宿主侧作用域样式命不中，表面/几何参数只能内联到菜单元素上。
  - `esc`：面板打开后 `Esc` 直接收起，并交还焦点给触发元素。
  - 触发器点击可收起：原实现点第二次会被 overlay 的 `open` 桥接重新打开。

- **`ce-container` 的 `direction`**（`auto`/`row`/`column`，默认 `auto`）：`auto` 仍按「直接子元素里有没有 `ce-aside`」推断方向，所以侧栏被自定义元素包一层（`<dsh-sidebar>` 内部才是 `ce-aside`）时原先必然判成纵向；显式传 `direction="row"` 即可，不传时行为与旧版一致。
- **`ce-header` / `ce-footer` 的 `height`**（默认 `56`，数字按 px、字符串原样写入）：两者此前硬编码 `height:56px`，任何非 56px 的页头/页脚只能在外部用类名提权重覆盖；现在改为组件参数（内联样式），消费方的类规则可以只留排版属性。
- **`ce-list-item` 折叠态自动提示**（对齐 AntD Menu `inlineCollapsed` / shadcn `SidebarMenuButton tooltip`）：`collapsed` 时若未显式设置 `tooltip`，气泡内容回落为 `heading`；展开态仍只用显式 `tooltip`，旧行为不变。新增 `tooltipPlacement`（默认 `right`）供右侧栏改 `left`。此前组件文档写了「折叠后悬浮显示 title」，但 `tooltip` 指令只读 `tooltip` 属性，折叠态实际没有任何回落，调用方必须把功能名重抄一遍。
- **`ce-list-item` 的 `prepend` part**：左侧容器原先只有内部类名 `.ce-list-prepend`，没暴露 `part`，折叠态（`grid-template-columns: 1fr 0 0`，图标列吃满整行）无法从外部把图标居中——消费方只能改库内样式。现在 `::part(prepend)` 可用，属于纯新增，不影响既有选择器。
- **折叠动画的时长开关**（默认值全部等于旧行为，不改像素）：
  - `ce-list` / `ce-list-item` 原先在 `:host`、`.ce-list`、`.ce-list-container`、`.ce-list-item`、content、append、heading、subheading 上各写死一条 `transition 0.3s`，消费方既无法整体关闭，也无法和外壳对齐 ⇒ 出现「行在动、外壳不动」的错帧。现在统一走 `--ce-list-transition-duration` / `--ce-list-transition-timing-function`（默认 `.3s` / `ease`），设 `0s` 即让行几何瞬时到位、把动画交给外壳。
  - hover 底色渐变拆出 `--ce-list-item-hover-transition-duration`（默认 `.3s`），不再被折叠开关牵连。
  - `ce-aside` 新增 `--ce-aside-transition-duration` / `--ce-aside-transition-timing-function`：默认 `0s`（旧行为是宽度瞬时切换），设为 `.3s` 后侧栏折叠由外壳单点拥有 width 过渡。

### Changed

- **开发脚本合并为 `gen` / `check` / `verify` 三个入口**：`scripts/gen.mjs` 统一 `entries` / `types` / `exports` 生成（`--check` 只校验），`scripts/check.mjs` 统一 `contracts` / `props` / `fonts` / `colors` 检查（`--json` / `--strict` / `--update` 仍只作用于对应子项），`scripts/verify-package.mjs` 保持独立。npm 脚本收敛为 `gen` / `check` 两个统一入口，细分项通过 `node scripts/... <target>` 调用；检查规则与退出码语义不变。
- 移除未使用的 `vite-plugin-compelem-sfc` 及 `.ce` 解析扩展：仓库已无 `.ce` 单文件组件，构建与测试统一走手写 `.ts`，少一个构建期依赖。
- 补齐 npm 元数据：MIT 许可证、repository/homepage/bugs/keywords；`browserslist` 调整为 Firefox 101 / Safari 16.4（与 `adoptedStyleSheets` 实际支持一致）；移除未使用的 `@vitest/ui`。
- 覆盖率阈值按实测基线更新为 statements/lines 28、branches 67、functions 25；`src/types/components.ts` 重新生成（103 个标签、60 个含事件）。
- 硬编码颜色/字号债务清零：表格图标改用 `--ce-color-error*`，`ce-segmented` 字号改用 `--ce-font-*`，阴影/遮罩按契约标注豁免。
- **依赖声明**：`compelem` / `myfx` / `uiik` 由 `dependencies` 改为 `peerDependencies`（范围约束），并保留在 `devDependencies` 供本地构建。避免宿主应用出现两份 compelem 运行时与重复的 customElements 注册表。
- **`exceljs` / `compelem-router` 改为可选 peer**（`peerDependenciesMeta.optional`），不再随库安装；`exportExcel` 与 `ce-card` 的 `to` 在缺失时按既有逻辑降级并给出提示。
- **子路径类型**：`compelem-ui/ce-*` 的 `types` 指向各自的 `dist/ce-*.d.ts`，不再统一指向 `dist/index.d.ts`。
- **构建产物**：每个 entry 独立产出 `.d.ts`；`vite-plugin-dts` 关闭 `insertTypesEntry`，消除 `.d.ts` 中重复的 `export *`。
- **README** 与产物对齐：移除不存在的 `umd` / `style.css` / `npm run dev` 说明，补充引入方式、主题令牌、peer 版本矩阵与发布校验流程。
- **`ce-dropdown` 的 `minWidth` 默认值**：由固定 `10rem` 改为「未显式设置时取 `width`，`width` 也未设置时才回落到 `10rem`」。原先 `width="280"` 只把 overlay 的内容容器撑到 280，菜单表面仍停在 10rem（160px），面板与可见表面不一致；显式传 `min-width` 的用法不变。
- **`ce-dropdown` 触发器排版**：宿主由 `inline-block` 改为 `inline-flex`，并把 overlay 的排版改为 `display:contents` 透传，使 `slot="trigger"` 的元素成为宿主的 flex 子项。触发按钮因此与相邻按钮同高对齐（不再被行盒基线抬升），flex 容器里也可靠 `flex:none` 保持固有宽度。
- **`ce-dropdown` 触发器命中判定**：改用 `event.composedPath()` 判断事件是否落在触发元素上。嵌套 shadow 中冒泡到 `document` 的 `event.target` 会被重定向为最外层宿主，原先的 `trigger.contains(e.target)` 恒为 false，导致「点触发器收起」失效。
- `files` 不再包含 `src/icons`（图标以 `dist/icons.es.js` 发布）。
- **`ce-menu` 勾选列**：未显示的 radio 圆点改为 `display:none`，不再以 `visibility:hidden` 占位；已选中状态的像素不变。
- **`ce-menu` 勾选单元格**：移除行模板上按渲染期 `hasCheck` / `checkPosition` 计算的外层 `visibility`，可见性统一由内层 `.ce-menu__check` / `.ce-menu__dot` 控制。`items` 晚于首次渲染赋值时，外层行样式不会被补丁更新，导致已选中项的标记被一起藏掉；现在与实际勾选状态一致，定制项（`custom`）仍由 `.is-custom` 规则隐藏勾选单元格。
- **`ce-menu` / `ce-dropdown` 的 `checkIcon` 改为图标引用**：原先接收一段「带内联样式的 SVG HTML 字符串」，消费方必须自己拼 svg 才能改尺寸——这既是重复实现，也只能绕过组件渲染 `<ce-icon>`。现在接受**已注册图标名**（`"c-svg-check"`）或**图标模板函数**（`Check`），由行内的 `<ce-icon>` 解析；默认仍是内置 `Check`。尺寸改由新令牌 `--menu-check-size` 控制（默认 `1em`，等于旧行为）。⚠️ 传 HTML 字符串的旧写法不再生效。
- **`ce-dropdown` 面板透传**：新增 `placement`（默认 `bottom-end`）、`width`（面板宽度）、`minWidth`、`maxHeight`、`radioStyle`（默认 `dot`）、`checkPosition`（默认 `start`）、`checkIcon`，均可直接对应到内部 overlay / menu；不传时行为与旧版一致。自定义面板内容（如搜索头）仍用 `ce-overlay` + `ce-menu` 组合：Overlay 会把菜单搬进自己的 shadow，声明式 `header` 插槽无法跨树转发。
- **`ce-dropdown`**：改为基于 `ce-menu` 实现（不再依赖 list-picker）。`items` 中的 `null` 现在渲染为分割线，并可使用 `section` 分组标题、`children` 子菜单、方向键导航与 `menu`/`menuitem` ARIA；`select`/`hover` 按 `data-path` 回查**原始 item**，事件顺序调整为「先 `select` 后关闭」；补齐 `open`/`close` 事件并同时派发原生 DOM 事件；`setItems` 改为 `updateProps` 整数组替换，运行期更新可靠刷新。

- **`ce-input-number` / `ce-input-mask` / `ce-input-otp` 的输入阶段不再做合法性判断**：原先在 `input` 事件里裁剪/丢弃不合规字符，输入法组合期间会把候选串清掉（`ce-input-otp` 还会 `preventDefault` 直接打断组合）。现在输入阶段只透传原文，约束统一在失焦时执行：`ce-input-number` 失焦才裁剪数字前缀、夹取 `min`/`max`、套 `precision`/`pattern`；`ce-input-mask` 的 IME 上屏文本原样保留，失焦才按掩码重排；`ce-input-otp` 失焦才清掉与 `type` 不符的字符。相应地，`ce-input-number` 的 `value` / `update:value` 只在提交时更新（输入中的实时值仍可从 `input` 事件拿到）。
- **`ce-input-mask` 的 `blocks` 范围约束延后到失焦**：输入阶段只记账（`__rangeDirty`），不再把中间态改成边界值（时间输入 `25` 点被当场改成 `23`）。失焦时统一钳制，并在提交值变化时补发一次 `change`。

### Removed

- `demo/` 及其脚本/配置、`docs/`、`_legacy-ce/`、ESLint 配置与依赖、`scripts/leak-probe.mjs`，以及无引用的 `toast.ts`、`validators.ts`、`Drawer.ts.bak`。
- `package.json` 的 `dependencies` 字段（内容全部迁至 `peerDependencies` + `devDependencies`）。
- **`DropdownItem`（`ce-dropdown-item`）**：只有空壳、没有任何行为的公开组件，连同其 `ce-dropdown-item` 入口、根导出与 `exports` 映射一并移除（本条此前已记录，但源码与 `package.json` 的映射仍在；现已随 `gen-package-exports` 重新生成，共 101 个组件入口）。原下拉菜单的声明式用法不受影响（`ce-dropdown` 一直只消费 `items` 数组）。

### Fixed

- **`toast.clear()` 漏清通知**：原先只移除 `ce-message`，`ce-notification` 仍留在页面上；现在两类浮层一并清理。
- 契约检查失败项：补声明 `Table` 的 `fillcolorchange` 与 `FieldContainer` 的 `sort`，移除重复的 `currentchange`；字号/颜色检查恢复通过。
- **`ce-input-otp` 的 `value` 从不更新**：`onInput` 只把 `valueAry` 拼接后写回 `value`，却从未把键入的字符写进 `valueAry`（删除路径依赖的 `key` 属性也从未设置，下标恒为 0）。现在按格位维护 `valueAry`（长度恒为 `length`），字符落格即同步 `value`，删除/前移按真实格位搬运。

- **`ce-list` 首帧不下发 `collapsed` / `appearance` / `space` / `size`**：这些状态原先只在 `slotChange` 与各自的 `@watch` 里透传给子项。按需加载时 `<ce-list-item>` 在 `slotChange` / `mounted` 触发的那一刻**还没被升级**，`it instanceof ListItem` 恒为 false；`@watch('collapsed')` 又是 `immediate:false`，初始值不算「变化」⇒ **一开始就折叠的列表，子项完全不知道自己折叠**（图标不居中、标题不隐藏，只有用户手动切换一次后才正常）。现在抽出 `_syncItem(it)` / `_syncItemProps()`，`List.mounted()` 补一次，`ListItem.mounted()` 反过来向父列表拉一次（两条时序都覆盖）。
- **`ce-list-item` 折叠态提示缺失**：见上方 Added 条目——组件文档承诺「折叠后悬浮显示 title」，实现里却没有这条回落。
- **`ce-input-number` 的增减按钮/滚轮/方向键对模型不可见**：三条路径原先只写内部显示值 `__innerValue`，既不写 `value`、也不发 `input` / `change` / `update:value`，只有 `addStep` / `subtractStep` 经 `onBlur` 补发一次 `change`。表现为按钮能改显示、消费方（`@update:value` 双向绑定、表单提交）收不到新值。现统一走 `__step()`：夹取 → 显示值 → `value` / model → `input` + `change`。
- **`ce-input-number` 增减按钮的点击命中区过小**：两只图标各约 20×17px，`@click` 只绑在图标本身。按下与抬起分别落在两只图标上时 click 的目标是容器 `<div>`、抬起落到容器外时目标更外层，两种情况都静默无响应。现改为容器上的 `@mousedown`，按按下位置的上下半决定方向，整个区域都可点。
- **`ce-input-number` 聚焦态步进被失焦回滚**：点按钮会让输入框失焦，随后的 blur 提交按 DOM 现值取值；若步进只改 state，DOM 还停在旧值，刚步进的结果被回滚（键入 `5` 点“上”后显示仍是 `5`）。现在步进同时写回真实 `<input>`。
- **`ce-input-number` 上下方向键无效**：`keydown` 监听注册在宿主的冒泡相位，而内层 `ce-input` 的处理器会 `stopPropagation`，事件到不了宿主。现改为捕获相位。
- **`ce-input-number` 越界输入失焦后既不夹取显示、也不夹取 `value`**：`setValue` 只改内部 `__innerValue`，夹取结果从不回写 `value`；而内层 `ce-input` 只通过 `value` 属性同步，**用户键入过的输入框带 dirty 标记、不再吃 attribute** ⇒ 键入 `123123` 失焦后显示与 model 都停在越界值（`min=0 max=10` 也一样）。现在 `Input` 新增 `syncInputValue()` 用 property 回写原生控件，`setValue` 把夹取/精度处理后的值回写 `value`。
- **`ce-input-number` 的 `value="0"` 显示空白**：`value` 与 `changeValue` 合在同一个 `@watch` 里，初始化阶段 `changeValue` 的 `undefined` 被当成"清空"，刚回显的 `0` 立刻被抹掉（`<ce-input-number min="-10" max="10" value="0">` 见空框）。现拆成两个 watch：`changeValue` 只在为空以外的情形、且 `value` 也为空时才作为值来源。

### Known issues

- **全量注册入口为 `compelem-ui/register`**：内部 `export * from './index'` 后调用 `defineComponents()`，会注册全部标签；单文件、不可 tree-shake，生产环境仍推荐 `compelem-ui/ce-*` 子路径。
- Sass legacy JS API 弃用告警仍存在（源自 `?tmpl` 的 SCSS 处理链），Dart Sass 2.0 前需升级处理链。

## [0.1.0]

首个版本。
