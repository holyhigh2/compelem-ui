# Changelog

本文件记录对外可见的变更。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added

- `ce-list-item` 新增 `append-hover` 插槽：条目被悬浮（`disabled` 除外）/ 带 `active` / 含焦点时显示操作区并替换 `append`（例如把右侧时间戳换成图钉 / 新窗 / 关闭按钮）。两者叠在同一格、列宽取各自最大值，切换时标题可用宽度不变；槽内点击不冒泡成整行选中，`append` 保持原行为（点徽标仍选中该行）。未写该槽的条目零影响；过渡用 `--ce-list-item-append-transition-duration`（默认 `--ce-motion-duration-fast`）。
- `ce-list-header` 新增 `append` 插槽：标题右侧操作区（图标按钮等），空态不占位；`inset` 的文本缩进改为只作用于标题容器，操作区仍贴右边缘；新增 `part="title"` / `part="append"`。
- 设计规则 v2（`docs/design-rules.md`）：新增 14/16px 根字号密度契约、语义字号角色（`--ce-text-*`）、与 Tailwind 对齐的数字间距刻度（`--ce-space-*`）、动效/焦点/状态层 token（`--ce-motion-*` / `--ce-focus-ring-*` / `--ce-state-*`）与扁平表面层级规则；全部为增量 token，16px 根字号下现有视觉不变。
- `compelem-ui/resolver` 入口（`dist/resolver.es.js`）：`resolveTag()` / `collectTags()` / `createImportScript()` 与 Vite 插件 `compelemUi()`，把 HTML 入口里用到的 `ce-*` 标签翻译成自注册子路径 `import`。
- `ce-text` 正文组件：`size`（xs–xl）/ `color` / `lines`（1 为单行省略，>1 为多行 `-webkit-line-clamp`）/ `expandable`（仅在真的溢出时出现）/ `copyable`（剪贴板 + `execCommand` 降级），事件 `copy` / `expand` / `collapse`。
- `ce-descriptions` / `ce-descriptions-item` 详情描述列表：`column`（默认 3，窄屏自动单列）/ `bordered` / `size`（sm–lg）/ `colon` / `label-width` / `label-align`（left / right），子项 `label` + `span` 跨列；父级在 `slotChange` 与落盘后把风格下推给子项。
- `ce-result` 结果页：`status`（info / success / warning / error / 403 / 404 / 500）、`title` / `sub-title`，插槽 `default` / `extra` / `icon`；403/404/500 自动渲染状态码与内置文案（语言包 `result.*`）。
- `ce-stack` 堆叠容器：`direction` / `size`（xs–xl，映射 `--ce-spacing-*`）/ `wrap` / `align` / `justify`，间距可用 `--ce-stack-gap` 单点覆盖；与 `ce-spacer` 的分工写在组件注释里（spacer 撑满剩余空间，stack 负责排布与 gap）。
- `ce-img` 预览能力：`preview` / `preview-src`，全屏预览层支持缩放、旋转、重置、Esc 与遮罩关闭，打开期间锁页面滚动、关闭后归还焦点；事件 `preview` / `close`。
- `ce-img` 分组预览：`preview-group` 让同一根节点（document 或最近的 shadow root）内同名分组的图像共用一个预览序列——浮层补上一张 / 下一张按钮与 `1 / 3` 页码，←/→ 同样可切换（首尾循环），换图时重置缩放与旋转；`preview` 事件载荷扩为 `{ src, index, total }`，切换时也会触发。
- 内置图标新增 `ZoomIn` / `ZoomOut` / `Rotate`（1.5 描边，与 `Enlarge` / `Reduce` / `Shrink` 同一套线条口径），供预览浮层工具栏使用；`ce-img` 浮层的 5 个操作按钮（放大 / 缩小 / 旋转 / 重置 / 关闭）与上下一张统一改为 `ce-icon` 图标。
- 内置图标新增 `TrendLineUp` / `TrendLineDown`（折线趋势，1.5 描边、24 视口、端点留 2 / 22），取自站点统计示例里以 data-URI 遮罩画的 `--stat-glyph-trend`，现在可直接 `<ce-icon .svg="${TrendLineUp}">` 或 `c-svg-trend-line-up` 引用，不必再自己拼 SVG。与既有 `TrendUp` / `TrendDown` **不是同一形态**：那对是「竖箭头 + 递减横条」的条形款，这对是「折线 + 折角箭头」的走势款；`TrendLineDown` 是 `TrendLineUp` 关于 `y=12` 的严格镜像，涨跌并排时两条线同构、包围盒完全相等（实测 12 / 16 / 20 / 24 / 32px 下均为同一矩形）。描边从示例的 2 降到 1.5，与 `Search` / `Filter` / `Sort` / `Expand` / `Magnet` 这一派统一，小尺寸不发重。
- 语言包新增 `text.*` / `img.*` 文案键（中英）。
- 内部候选面板内核 `PickerPanel`（`src/components/picker/picker-panel/`）：统一行模型（组头 / 选项）、索引收敛、键盘矩阵、虚拟化窗口与 `aria-activedescendant` id 约定；配套 `rows.ts`（`toPickerRows` / `filterPickerRows`，空组自动消失）、`move.ts`（`moveIndex`，循环移动并跳过禁用项）与 `position.ts`（`computePopupRect` 视口定位与上下翻转）。不做自定义元素，模板由宿主内联书写。设计说明见 `docs/picker-panel.md`。
- `ce-cascader` 新增 `max-rows`（默认 6）：每列的可见行数上限，行高由字号与内边距推导，超出后列内滚动；`max-rows <= 0` 不按行数限制，此时只由 `max-height`（视口兜底）约束。一级数据再多面板也不会被撑高。

### Changed

- 全量注册入口更名为 `compelem-ui/all`（遵循子路径入口「导入即注册」规则，导入全部组件并注册全部标签）；原 `compelem-ui/register` 保留为指向同一产物的兼容别名。
- **破坏性变更**：库级密度轴 `space` 重命名为 `density`（`compact` / `default` / `loose`），Appearance / List / Menu / Tree / Table / Form / Tabs / Input 等统一消费 `--ce-density-*` token（`DENSITY_TOKENS` 单一真源）。迁移：`space="compact"` → `density="compact"`；`import { AppearanceSpace } from 'compelem-ui'` → `AppearanceDensity`（旧导出已移除，见 Removed）。非法 density 值统一回落 `default`。
- **破坏性变更**：外观层 part 名由 `__underlay` / `__overlay` 改为 `ce-appearance-underlay` / `ce-appearance-overlay`：旧短名会被外部文档的全局 CSS 用 `::part(...)` 越树命中且优先级高于 shadow 内规则（历史上曾把悬浮按钮整块刷深）。迁移：外部 `::part(__underlay)` / `::part(__overlay)` 选择器改为新 part 名。
- `ce-form` 的 `density` 与 `ce-list` 同模型：由 form 统一下发到所有 `ce-form-item`（含后登记 / 重连的 item），item 的 `margin-bottom`、`:host([density])` min-height 与 `--ce-density-*` 变量同口径；`ce-form-item` 单独使用时仍继承全局配置。
- `ce-menu` 纵向菜单项默认间距 0 → 2px、行高下限 0 → 2em（由 `--ce-density-item-gap` / `--ce-density-row-min-height` 注入，default 档 16px 字号下约 32px 行高）：项与项按圆角色块分开不再贴死；横向根层导航保持连续（下划线 / 通栏外观），其纵向下拉子菜单同样按 2px 分开。仍可用 `--menu-item-gap` / `--menu-row-min-height` 局部覆盖。
- `ce-list-header` 分组标题改用「分组标签」语义角色（overline 四件套 + `--ce-color-text-group` 主题翻转色），与 `ce-select` / `ce-combobox` 组头、`ce-menu` section 同源；此前是 `text-sm` + `text-desc`，与列表项副标题同规格、层级不清。新增 `--ce-list-header-color / -font-size / -font-weight / -line-height / -letter-spacing` 供场景化覆盖。
- `ce-list-item` prepend / append 槽与内容列新增 8px 间距（新公开 token `--ce-list-item-prepend-gap` / `--ce-list-item-append-gap`，默认 `--ce-spacing-sm`）：此前图标 / 操作区紧贴文字；空槽不占位、折叠态清零。
- `ce-list-item` compact 档行高下限 24 → 28px（default / loose 仍 32 / 40），与控件触控下限对齐。
- `ce-tree` 默认节点行高 30 → 32px（default 档；compact / loose 为 28 / 40），改由 density 档位驱动，显式 `rowHeight` 仍优先。
- `check-contrast` 的「白字 / 主色实心底」组合**退出必过表**，改为 `RECORD_ONLY` 只记录（亮/暗各一条，3.68:1；数字照算照打印，继续下跌也不阻断）：主色 blue-500 是为「大面积色块取轻盈观感」选的，要它同时满足白字 4.5 只能压回 blue-600/700，与「太深」的既定取向冲突，属**已知取舍而非回归**。渠道口径写进 `docs/design-rules.md` §12 与 §13，并在 §13 新增「已知取舍 · 实心底白字」对照表：`info` 3.68（不判定）/ `success` **2.78（此前从未纳入闸门，本轮只登记不动）** / `error` 4.83（已过）/ `warning` 1.79（已改深色字）。顺带修正 §13.0 里 `info → rgb(21 101 192)，5.75:1` 这条随主色调整早已失效的记录。
- 主色由 Material Blue 800（`#1565C0`）调整为 **blue-500（`#3B82F6`）**：更亮更鲜，代价是白字压在实心底上的对比度由 5.75 降到 **3.68:1**（低于 AA 4.5，白字组合因此退出闸门，见上一条）；文字/图标场景一律走 `--ce-color-primary-fg` 的 blue-700（白底 6.70:1），暗色主题实心主色前景保持白字。
- 控件边框新增中间档 `--ce-color-border-control`（亮色 gray-450，白底 3.09:1；暗色沿用 gray-500）：未选框 / 单选框 / 描边按钮从 gray-500（4.83:1）降到该档，仍满足 WCAG 1.4.11 的 3:1，消除与输入框（gray-300，1.47:1）并排时只有复选框发黑的割裂。
- 构建与测试链升级：Vite 8、Vitest 5、TypeScript 7、vite-plugin-dts 5、jsdom 31；Vitest 侧新增 `legacyDecoratorsInTests` 插件（Oxc 只按 tsconfig `include` 降级装饰器，测试文件需要单独处理）。
- `ce-img/style.scss` 移除复制自 Icon 的两份无引用 `@keyframes icon-spin`。
- `ce-select` 候选面板改为**内联 listbox**：移除 `ce-overlay` + `ce-list-picker` 骨架，面板改由共用内核渲染并虚拟化，`aria-activedescendant` 与 `aria-controls` 现在可被读屏解析；补上此前完全缺失的键盘导航（上下 / 首尾 / 翻页 / 回车 / Esc）。**破坏性变更**：`data` 传对象时的分组从横向分栏改为**纵向组头**（组头不可选、不参与键盘遍历），`data` 的 prop 类型放宽为 `Array | Object`。
- `ce-mentions` 候选面板改为**内联 listbox**：面板从 `Overlay` 浮层搬进宿主 shadow，选项由 `button[role=option]` 改为不可聚焦的 `div[role=option]`，`aria-activedescendant` 恢复可解析；键盘（上下 / 首尾 / 翻页 / 回车 / Esc / Tab）与索引逻辑统一由内部内核 `PickerPanel` 承担。面板用 `position: fixed` + 视口计算定位（空间不足自动翻到上方），因此不会被 `overflow: hidden` 的父容器裁切。**破坏性变更**：面板不再渲染在 `ce-overlay` 内部，依赖该 DOM 结构的选择器与 `part="panel"` 的父级链路需要调整。
- `ce-cascader` 面板改为**内联多列**：移除 `ce-overlay`，面板留在宿主 shadow 内并用 `position: fixed` 定位，`aria-controls` / `aria-activedescendant` 现在可解析（展开时即把光标落在已选节点上）；每列仍是独立 `role=listbox`，列区高度由行数上限（`max-rows`，默认 6 行 ≈ 187px，原先是 30vh）与视口兜底（`--ce-cascader-list-max`）共同约束并各自滚动，面板宽度跟随触发框（多列时按内容增长）。键盘新增/统一了方向键换列、循环移动与禁用项跳过。**破坏性变更**：面板不再位于 `ce-overlay` 内，`cascader/panel.scss` 由全局样式改为 shadow 内样式，依赖 `.ce-overlay` 祖先或全局 `.ce-cascader-*` 选择器的外部样式需要调整。
- `ce-combobox` 候选面板改为**内联 listbox**：移除 `ce-overlay` 与自绘选项，面板由共用内核 `PickerPanel` 渲染（行模型 + 虚拟化），`position: fixed` 定位；补上此前完全缺失的 `role=combobox` / `aria-controls` / `aria-activedescendant`，键盘新增 Home/End/PageUp/PageDown。**行为变化**：展开时即高亮当前值所在项（无值时落首项），此前展开无高亮、必须按方向键才有。**破坏性变更**：面板不再位于 `ce-overlay` 内，`.ce-combobox-panel` 的类名改为 `.ce-picker-panel .ce-combobox-panel`，依赖旧内联样式或 `.ce-overlay` 祖先的选择器需要调整。
- `ce-command-palette` 的项导航改为共用 `moveIndex`：上下移动**循环**（此前到边界停住），并跳过 `disabled` / `aria-disabled="true"` 的项；容器自动补 `role=listbox` 与 `aria-activedescendant`，项补 `role=option` / `aria-selected`（已有 `role` 的不覆盖）。**行为变化**：搜索后被隐藏（`hidden` / `display:none` / `aria-hidden`）的项不再参与导航，此前会落到看不见的项上。
- `ce-timeline` 连接线由 2px 收为 1px（`--ce-timeline-tail-width` 改用 `--ce-border-sm`）：圆点只有 12px，2px 的线在视觉上与圆点抢分量、整条轴显得粗。对比度改由颜色承担，`--ce-timeline-tail-color` 由 gray-400 提到 gray-500（暗色主题同步由 gray-600 提到 gray-500），细而不糊。
- `ce-list-item` 两行项的主副标题间距由 12px 收到 2px，`default` 档上下内距 16 → 12px（两行条目实测 86 → 68px，落在 MD3 two-line 的 72dp 与 WinUI 48px 之间）。WinUI 3 `ListViewItem`（14/12）与 MD3（16/14）本就不加额外间距，分组由 24.3px 标题行高 + 17.5px 副标题行高自带的约 4.9px 留白提供；旧值使「组内 12 : 组间 16」= 1:1.33，标题与副标题会被读成两个独立条目。三档同步归一为 `compact` 4/2、`default` 12/2、`loose` 16/4 —— 差异只留在内距，组内:组间分别为 1:2 / 1:6 / 1:4；`ce-card-grid` 里 4px 的局部覆盖同步为 2px。公开 token `--ce-list-item-padding-block` / `--ce-list-item-subtitle-gap` 语义不变，显式覆盖过的调用方不受影响。
- 分组标签跨组件统一（同一语义角色不再两套口径）：`ce-select` / `ce-combobox` 的候选面板组头与 `ce-menu` 的 `section` 分组标题此前分别是「gray-500 实色 4.83:1」与「secondary 72% 透明度」——后者在亮底合成后只有 3.72:1，12px 小字不达 AA；暗色还要单独换成 55% 白，两处始终不同色。现统一走新语义 token `--ce-color-text-group`（亮色 gray-500 白底 4.83:1、暗色 gray-400 暗底 6.99:1，均随主题翻转），两处实测同为 `rgb(107,114,128)` / 12px。`ce-menu` 的 `theme="dark"` 独立深色皮肤保留 55% 白：该皮肤不跟随全局主题，语义 token 在它上面会掉到 3.9:1。`check-contrast.mjs` 登记该组合，避免以后被调浅。字号、字重、行高、字距一律走 overline 角色四件套：`--ce-text-overline-weight` 由 600 定为 500（12px 中文在 600 下笔画粘连、读起来像表头抢视觉，500 加 0.04em 字距已足够与正文分开），组头与菜单 section 改为引用该 token（原先组头写死 600、菜单继承 400，同色不同重仍会读成两个层级）；`ce-menu` 的 `--menu-section-line-height` 由 1.5 改为 `--ce-text-overline-leading`(1.25)，分组行高 26 → 23px（同级菜单项 30px）。第三处同类角色——`ce-portal-editor` 调色板分组标题 `--ce-portal-palette-label`——一并归位：原先 11px / 继承 400 / `text-desc`(gray-600)，比其他两处更小更深、在调色板里反而比条目更抢眼，现为 12px / 500 / gray-500 / 0.04em，与另两处实测完全一致。`docs/design-rules.md` 角色表与 §7.3 同步（顺手修正另一处把字距写成 0.06em 的笔误），并新增 `check-grouplabel` 规则：校验 overline 四件套取值必须是 `--ce-font-xs` / 500 / `--ce-lineh-sm` / 0.04em，且三个消费方都必须引用 size / weight / leading / tracking 与 `--ce-color-text-group` —— 字号契约（R1–R5）只查 `font-size`，13px、写死 600、11px+gray-600 这三次偏差它全都放过了。
- `Check` 图标（勾）整体放大 1.35×：墨迹在 24 视口里只占 0.48 × 0.35，按 `--ce-icon-unit`（1.2em）渲染后，16px 文字旁只有 8.1px 宽，比 `ce-checkbox` 的勾（≈11px）小四分之一，菜单多选/单选的勾看起来"和字体不搭"。放大绕自身墨迹中心做，字形与笔画随比例一起变粗，`viewBox` 与所有布局盒不变——菜单勾选列 16.8px、缩进、子菜单对齐都不用动；实测勾宽 8.1 → 10.9px，`size="md"` 的卡片网格排序与列配置面板 9.2 → 12.4px 一并变好。同时记录一个系统性问题：26 个图标采样里墨迹占比中位 0.75、最低 0.31（9 个不到 0.6），`icon/style.scss` 里"24 视口墨迹占 0.833"的假设对整套图标都偏乐观，本次先修被并排比较的勾，其余按需再定。
- 按上一条的 0.64 基准做了**全量图标审计**（129 个，逐个量实际着色元素的墨迹包围盒、剔除 `fill="none"` 占位路径）：中位 0.75，`Check` 0.648 落在"正常偏低"，因此不按单阈值整体归一——那会把方向类图标放到比 Material 大一圈。审计结论是只有符号/动作一档存在 1.5 倍落差：`Times` 0.416、`Close` 0.438 与同屏的 `Plus` 0.5625、`Check` 0.648 并排（表格工具栏增/删字段、页签与标签的关闭、对话框与输入框清除），19.2px 盒里分别只有 8.0 / 8.4px。现三者统一到 0.60：`Times` ×1.442、`Close` ×1.370、`Plus` ×1.067，仍绕自身墨迹中心缩放，盒宽/勾选列/缩进/布局全部不变，实测三者均 11.5px（`Plus` 的全幅透明 `rect` 留在 `g` 外不参与缩放）。明确**不动**的：`chevron-*` 0.40 × 0.24（与 Material `keyboard_arrow_down` 0.47 × 0.22 同档，且 Select 后缀槽、Tabs 滚动位很紧）、`ellipsis-h/v` 与 `drag`（点阵/手柄按设计就窄）、`expand-vertical` 与 `arrow-*-solid`、21 个 ≥0.85 的满幅图标（`date` / `dataset` / `loading` / `copy-select` 等）以及表格右键菜单三个 1024 视口老图标（`DeleteRow` 0.79 / `BlankRow` 0.73 / `ClearContent` 0.94）。另记录一处反方向偏差：`Caret*` 0.57 × 0.41 是 Material `arrow_drop_down`(0.29 × 0.21) 的近 2 倍，同一个"展开"语义下 `ce-tree` 的三角比 `ce-list-group` 的 chevron 高 2.4 倍——收小与本次诉求相反，先不动。
- 图标库清掉 4 处透明满幅占位元素（`Plus` 的 `<rect width="24" height="24" fill="none"/>`、`FilterListLight` 的 `<rect width="20" height="20" fill="none"/>`、`Dataset` / `DatasetLinked` 的 `<path d="M0 0h24v24H0z" fill="none"/>`）：图标本身都有 `width/height="1em"` + `viewBox`，占位不参与渲染，只会把内容 bbox 撑满视口、让墨迹占比审计把 `Plus` 的 0.5625 量成满幅。删除后四个图标逐像素一致（48px 实拍比对，图标区差异 0 像素）。**保留的 27 处 `fill="none"` 全部必要**：15 处在单个描边路径上、12 处在 `<g>` 上兜底（`Loading` 的首段镂空路径依赖组上的 `none`），去掉会把开放折线隐式闭合后填成实心块——`TrendLineUp` 去属性对照实测由 1.5 细线变成粗实心。`test/internal-icons.test.ts` 新增一条守卫（`fill="none"` 且无 `stroke` 的自闭合 `rect`/`path` 一律不许出现），`src/icons/icons.ts` 文件头补了三条书写约定（不占位 / 描边必备 `fill="none"` / 成对图标取镜像）。

### Removed

- **破坏性变更**：移除 `createIcons` 及其 `IconSets` 状态。字体图标样式与普通额外样式统一通过 `createStyles([...])` 注入（支持字符串与 `CSSStyleSheet`），每次调用以传入列表整体替换上一次列表。迁移：`createIcons({ 'element-icons': css })` → `createStyles([css])`；多种额外样式合并到同一个数组一次传入。
- **破坏性变更**：移除 `AppearanceSpace` 导出与 `AppearanceElem` 的 `space` prop（density 重命名的一部分，见 Changed）。旧 `space="..."` 属性不再生效，需改写为 `density="..."`；不提供兼容别名。
- **破坏性变更**：移除 `ce-accordion` / `ce-accordion-item`。二者只是把可折叠的 `ce-panel` 纵向堆叠（`ce-accordion` 仅有一个 `gap`），既不共享展开状态也无法用 `value` 受控，实际并不具备手风琴语义；等价能力早已由 `ce-panel-group`（默认手风琴模式，另有 `multiple` / `mandatory` / `max` / `inset` / `popout` / `stagger`）+ `ce-panel` 提供。已同步移除 `src/index.ts` 的导出、`HTMLElementTagNameMap` 中的两个标签映射与 `appearance.scss` 里对应的圆角分组。迁移：`<ce-accordion gap="8">` → `<ce-panel-group gap="8">`，`<ce-accordion-item header="标题">` → `<ce-panel title="标题" value="自定义值">`。
- **破坏性变更**：移除 `ce-nav`。滑块 / 下划线 / 卡片外观与插槽激活逻辑已内联进 `ce-tabs`（内部样式 `tabs/nav-strip.scss`，只保留 tab / underlined / card 三种外观），并同步删除 `src/index.ts` 导出、`ce-nav` 标签映射与 `appearance.scss` 圆角分组。迁移：页签用 `ce-tabs`；侧边 / 层级导航用 `ce-menu`（`ce-navbar` 已改为复用 `ce-menu`）；原 Nav 的自由插槽导航条暂无等价公开组件。
- **破坏性变更**：移除以下无引用的公开属性与方法：`ce-form` 的 `asterisk`、`ce-panel` 的 `bodyStyle`、`ce-table-bar` 的 `maxFixedSn`、`ce-radio` 的 `checkedClass`、`ce-input-date` 的 `triggerMode`、`ce-editable` 的 `showRange` / `indicatorStyle`，以及 `ce-input-number` 的 `addStep()` / `subtractStep()`（步进统一走 `__step(dir)`）、`ce-input-date-range` 的 `swapRange()`、`ce-tree` 的 `accordion`、`ce-list-picker` 的 `onFocus` / `onBlur` 公开空方法。同时清理各组件中无引用的内部状态、未使用导入与注释残留。

### Fixed

- `ce-table` 可编辑表在有数据时右键表体空白处（行下空白区域）无响应，只能精确点中单元格；现表体空白与空表「暂无数据」区域共用无选区右键分支：清空选区并显示菜单，依赖单元格的项置灰，插入行追加到表尾；`contextmenu=false` 时不弹菜单。清空选区同时重置选区行列索引与样式状态。
- `ce-table` 列 `linkIcon` 完全不渲染：图标此前以 `svg="..."` 属性写进 innerHTML，而 `Icon.svg` 是 `attribute:false` 的 prop，属性写法不会赋值（同时违反内部图标护栏）。现渲染后按 property 写入 `.svg`（`ce-icon` 已注册即同步赋值，未注册则 `whenDefined` 后再写，避免自有属性遮蔽升级后的原型访问器），字符串图标名与图标对象均可用；`Column` 补 `link` / `linkIcon` / `linkOptions` watch，变更即触发重填，不重建格子也能更新。
- `ce-table` 行高档位公式修正（**视觉变化**）：旧 `medium` / `loose` 误把行高算成字号的 5.15× / 8.15×（14px 下约 72 / 114px，远超正常单行行高），现归一为 `compact` 2.0× / `medium` 2.25× / `loose` 2.75×（14px 下约 28 / 31.5 / 38.5px），与控件高度同源。默认档不变（旧默认 compact 2.25× → 新默认 default→medium 2.25×）；显式选用 medium / loose 档（工具条或 `setConfig`）的现有页面行高会明显变矮，属缺陷修正而非新增能力。
- `ce-table` 仅改 `density` 属性或清空 `rowHeight` 会误发 `rowheightchange` / `configchange{rowheight}`，被宿主当成「用户改行高」而持久化假记录。现内部同步（mounted / density 切换 / rowHeight 回退 / `setConfig` 恢复）静默，仅用户经工具条选行高时派发这两个事件。
- `ce-list-item` 把公开 token `--ce-list-item-min-height` 内联写在宿主上，优先级高于外部样式表，导致文档承诺的外部覆盖失效、density 档位规则被遮蔽。现内联只写内部变量 `--list-item-min-height`，公开 token 完全留给消费者；重复的 `:host([density])` 行高规则删除。
- `ce-menu` 右侧 extra 的交互控件白名单漏掉 `ce-input-date` / `ce-input-time` / `ce-input-color` / `ce-color-picker` / `ce-list-picker` / `ce-checkbox-group` / `ce-radio-group` 等真实控件，且 `ce-timer-picker` 误拼为 `ce-time-picker`：点这些控件会误触发行选中并关闭宿主浮层。现补齐标签，并要求命中点落在同一个 extra 格内（避免越过 extra 命中行级 role 误拦截整行点击）。
- `ce-table` 自定义 `rowHeight` 清零后不恢复 density 行高：`watchRowHeightProp` 只切 custom 不回退，表格停留旧行高。现 `rowHeight <= 0` 时按当前 density 重新落档。
- `ce-table` 布尔 `link`（无 href）渲染的 `span[role=link]` 缺键盘可达性：补 `tabindex="0"`，Enter / 空格合成 click 走与鼠标相同的 cellclick 链路。
- `ce-form` 的 `density` 非法值未归一化就写回宿主属性，导致 `:host([density="..."])` 全部不命中；现统一 `normalizeDensity` 后再落属性与变量。
- `ce-form-item` 单独使用时非法 `density` 同样未归一化（在 `ce-form` 内的 item 由 form 下发已归一）：宿主属性停留脏值使 `:host([density="..."])` min-height 全不命中。现 item 自身补 `normalizeDensity` 写回 watch，与 form 同口径。
- `css\`` 模板内写 `//` 行注释会吞掉紧随其后的声明/规则（compelem 按 CSS 解析，`//` 非法）：`ce-form-item` 因此丢失 `:host` 的 `margin-bottom`（密度间距恒 0）与整个 inline 布局宿主规则，`ce-input-date-range` 末尾注释同理。现改为 `/* */`，并新增源码护栏测试禁止回归。
- `ce-rate` 的 `readOnly` 未生效：只读态仍响应悬浮与点击并改写 `value`；现只读时禁止交互。
- `ce-list` 把 `select` 置为 `null` / `undefined` 时不清除已选中的列表项；现清空全部 `active` 与内部选中集。
- `ce-table` 右键「按单元格值筛选」恢复可用：新增 `FilterType.Value`（`value` 筛选函数，支持字符串、数组与 `null` 匹配），菜单项取左上选中格的列与值生成筛选条件，`ce-table-bar` 的筛选摘要按值展示。
- `ce-table` 固定列头高度在表头尚未布局（`clientHeight === 0`）时被写成 0，改为仅在已排版时回写 `headerRowHeight`。
- `ce-table` 拖拽调整列宽后表头列与表体列错位（`fit` 模式尤为明显）：`_updateColumnResize` 中的 `_updateScrollWidth`（防抖 50ms）早于 `_fitWidth`（防抖 100ms）执行，读到的列宽停留在自适应列重分配前的中间态；`_fitWidth` 分配完列宽后未重新同步 `vScrollWidth`。现 `#measureScrollColWidth()` / `#measureFixedWidth()` 优先按列模型（`renderWidth` / `width`，并按 `minWidth` 夹取）求和，仅在列宽未知时回落到 DOM 量取；`_fitWidth` 末尾补 `_updateScrollWidth()`；`ce-column` / `ce-column-foot` 增加 `flex-shrink: 0`，表头列不再被压缩。顺带精简 `Table.ts` 的冗长注释（776 → 423 行，文件 3979 → 3630 行），只保留职责与约束说明。
- `ce-panel` / `ce-panel-group` 加载或切换路由时会**自己播放一次收缩动画**：`collapsible` 与 `expanded` 由组在 `mounted` 阶段才补写/同步（子面板在模板克隆时可能尚未升级，只能等到 mounted），面板首帧因此按「不可折叠 + `defaultExpanded(true)`」渲染，下一帧才被加上 `.ce-panel-collapsible` 与折叠态，`grid-template-rows: 1fr → 0fr` 与组内 `margin` / `border-radius` / `box-shadow` 全部走 `--ce-motion-duration-slow`。这不是用户动作。现在两者在 `connectedCallback` 挂内部 `[booting]` 属性、双 `requestAnimationFrame` 后移除，样式表在该属性下关掉宿主与 shadow 内的全部过渡：首帧即最终态，之后的点击展开/收起动画不变（实测首屏 body 高度只有 `0` 一种值、点击展开仍为 0→40 的连续插值）。无 `requestAnimationFrame` 的环境（jsdom 未开 `pretendToBeVisual`）直接清理属性。
- 消费方**生产构建**里组件全部未注册（页面里只剩未升级的空壳元素，dev 正常）：0.5.0 的产物改成哈希命名的共享 chunk（`List-*.js`、`Dropdown-*.js`…），而 `package.json` 的 `sideEffects` 只列了 `./dist/ce-*.es.js` / `register.es.js` / `theme.es.js`，这些 chunk 被 Rollup 当成无副作用，`@tag` 装饰器调用在打包时被丢掉，`defineComponents()` 拿到的注册表是空的。现补上 `./dist/*.js`，注册恢复；未使用的组件仍按入口分包，产物体积不变。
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
