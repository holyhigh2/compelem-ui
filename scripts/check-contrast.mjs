#!/usr/bin/env node
/**
 * 对比度闸门 —— design-rules §12 的 `contrast` 检查（规则 R-C1）
 *
 * 为什么是静态解析而不是渲染测试：jsdom 不解析 CSS 变量层叠，getComputedStyle
 * 拿不到真实色值；而对比度只取决于令牌本身，所以直接读 src/css/root.scss 更准。
 * 效果：谁把令牌调浅了，这里立刻红，不用等视觉验收。
 *
 * 用法：node scripts/check-contrast.mjs [--json]
 */
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/css/root.scss', import.meta.url), 'utf8');

/** 收集调色板（"gray-500": 107 114 128,）与令牌解析关系 */
function scope(text) {
  const palette = new Map();
  const tokens = new Map();
  const aliases = new Map();

  for (const m of text.matchAll(/^\s*"([a-z0-9-]+)":\s*(\d+)\s+(\d+)\s+(\d+),/gm)) {
    palette.set(m[1], [+m[2], +m[3], +m[4]]);
  }
  for (const m of text.matchAll(/--ce-color-([a-z0-9-]+)-rgb:\s*(\d+)\s+(\d+)\s+(\d+);/g)) {
    tokens.set(m[1], [+m[2], +m[3], +m[4]]);
  }
  for (const m of text.matchAll(/--ce-color-([a-z0-9-]+)-rgb:\s*var\(--ce-color-([a-z0-9-]+)-rgb\);/g)) {
    aliases.set(m[1], m[2]);
  }
  for (const m of text.matchAll(/--ce-color-([a-z0-9-]+):\s*var\(--ce-color-([a-z0-9-]+)\);/g)) {
    aliases.set(m[1], m[2]);
  }
  for (const m of text.matchAll(/--ce-color-([a-z0-9-]+):\s*rgb\(var\(--ce-color-([a-z0-9-]+)-rgb\)\);/g)) {
    // 只在没有更早的 -rgb 映射时兜底，否则会覆盖
    // `--ce-color-bg-secondary-rgb: var(--ce-color-gray-100-rgb)` 这类真实映射。
    if (!aliases.has(m[1])) aliases.set(m[1], m[2]);
  }
  for (const m of text.matchAll(/--ce-color-([a-z0-9-]+):\s*rgb\((\d+)\s+(\d+)\s+(\d+)\);/g)) {
    tokens.set(m[1], [+m[2], +m[3], +m[4]]);
  }
  return { palette, tokens, aliases };
}

const darkAt = css.indexOf('[data-theme="dark"]');
const light = scope(darkAt > 0 ? css.slice(0, darkAt) : css);
const dark = scope(css.slice(darkAt));
const scopes = {
  亮色: { palette: new Map([...light.palette, ...dark.palette]), tokens: light.tokens, aliases: light.aliases },
  暗色: {
    palette: new Map([...light.palette, ...dark.palette]),
    tokens: new Map([...light.tokens, ...dark.tokens]),
    aliases: new Map([...light.aliases, ...dark.aliases]),
  },
};

function resolve(scopeName, name, depth = 0) {
  const s = scopes[scopeName];
  if (s.tokens.has(name)) return s.tokens.get(name);
  if (s.aliases.has(name) && depth < 8) return resolve(scopeName, s.aliases.get(name), depth + 1);
  // 令牌常写成 `--ce-color-bg-secondary: rgb(var(--ce-color-bg-secondary-rgb))`，
  // 解析到 `xxx-rgb` 时回退去调色板里找 `xxx`。
  if (name.endsWith('-rgb')) return resolve(scopeName, name.slice(0, -4), depth + 1);
  if (s.palette.has(name)) return s.palette.get(name);
  return null;
}

const lin = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/**
 * 必过组合。min 取值：正文 4.5（WCAG 1.4.3）、大字 3、
 * 边界/图标 3（WCAG 1.4.11）。规则见 design-rules §10。
 */
const PAIRS = [
  ['正文 text / bg', 'text', 'bg', 4.5],
  ['正文 text / bg-secondary', 'text', 'bg-secondary', 4.5],
  ['次要 text-secondary / bg', 'text-secondary', 'bg', 4.5],
  ['说明 text-desc / bg', 'text-desc', 'bg', 4.5],
  // 分组标签是 12px 小字（选择器组头 / 菜单 section），按正文口径要求 4.5。
  // 只对 bg 成立：两处组头都落在浮层底色 --ce-color-bg 上，不会压 bg-secondary
  ['分组标签 text-group / bg', 'text-group', 'bg', 4.5],
  ['标题 text-header / bg', 'text-header', 'bg', 4.5],
  ['激活 text-active / bg', 'text-active', 'bg', 4.5],
  ['主色前景 primary-fg / primary-bg', 'primary-fg', 'primary-bg', 4.5],
  ['主色前景 primary-fg / bg', 'primary-fg', 'bg', 4.5],
  ['错误前景 error-fg / error-bg', 'error-fg', 'error-bg', 4.5],
  ['错误前景 error-fg / bg', 'error-fg', 'bg', 4.5],
  ['成功前景 success-fg / success-bg', 'success-fg', 'success-bg', 4.5],
  ['成功前景 success-fg / bg', 'success-fg', 'bg', 4.5],
  ['警告前景 warning-fg / warning-bg', 'warning-fg', 'warning-bg', 4.5],
  ['警告前景 warning-fg / bg', 'warning-fg', 'bg', 4.5],
  ['白字 on-error / error', 'on-error', 'error', 4.5],
  ['控件边界 border-strong / bg', 'border-strong', 'bg', 3],
  ['控件边界 border-control / bg', 'border-control', 'bg', 3],
];

/**
 * 只记录、不判定的组合。
 *
 * `白字 on-info / info` 曾在必过表里，主色定成 blue-500（rgb(59 130 246)）后它稳定报
 * 3.68:1 < 4.5（亮/暗主题各一条）。这是**已知取舍**而不是回归：大面积实心色块取的是
 * 轻盈观感，blue-500 是设计上选定的品牌色（blue-600 曾因「太深」被否），要它同时满足
 * 「白字 4.5」只能回到更深的蓝。因此该组合退出闸门，但继续算、继续打印——数字一旦
 * 继续往下掉（换色板、改 on-info），这里仍然看得见，只是不再阻断 `npm run check`。
 *
 * 后果写清楚：14px 白字压在 blue-500 上确实不达 AA，只有「大字（≥18.66px 粗体 / 24px）」
 * 或「纯图标」档的 3:1 能过；内部项目与自有品牌可用，对外合规场景需要宿主自己换色。
 * `docs/design-rules.md` §12 / §13 与本文件保持同一口径。
 */
const RECORD_ONLY = [
  ['白字 on-primary / primary', 'on-info', 'info'],
];

/**
 * 浅色主色文字：已知取舍，只记录不判定（暗色同组合仍必过）。
 *
 * 产品决策：全库只保留一档主色蓝 blue-500，凡以主色写字（pale 按钮、信息链接、
 * message info、tree/级联选中态）都用原色，废除 blue-700 深墨档。代价是亮色下
 * 主色文字白底 3.68:1、blue-50 底约 3.5:1、10% 主色底约 3.3:1，均低于 AA 4.5。
 * 与 RECORD_ONLY 的白字组合同一性质：数字照算照打印，换色板时仍看得见，只是
 * 不再阻断 npm run check。暗色 primary-fg / text-active 提亮到 blue-300
 * （9.84:1），继续走必过闸门。docs/design-rules.md §13 与本文件同一口径。
 */
const RECORDED_IN_LIGHT = new Set([
  '激活 text-active / bg',
  '主色前景 primary-fg / primary-bg',
  '主色前景 primary-fg / bg',
  '主色前景 primary-fg / 10% info 底',
]);

const failures = [];
const lines = [];
const recorded = [];
for (const [scopeName] of Object.entries(scopes)) {
  for (const [label, fg, bg, min] of PAIRS) {
    const a = resolve(scopeName, fg);
    const b = resolve(scopeName, bg);
    if (!a || !b) {
      failures.push(`[${scopeName}] ${label} — 令牌解析不到（${fg} / ${bg}）`);
      continue;
    }
    const r = ratio(a, b);
    if (scopeName === '亮色' && RECORDED_IN_LIGHT.has(label)) {
      const line = `  – [${scopeName}] ${label} ${r.toFixed(2)}:1（记录，不判定）`;
      recorded.push(line);
      lines.push(line);
      continue;
    }
    const ok = r >= min;
    if (!ok) failures.push(`[${scopeName}] ${label} = ${r.toFixed(2)}:1 < ${min}:1`);
    lines.push(`  ${ok ? '✓' : '✗'} [${scopeName}] ${label} ${r.toFixed(2)}:1 (≥${min})`);
  }
}

/**
 * 悬浮/按下态：语义原色以 --ce-opacity-underlay 叠在表面色上，文字压在这层「同色底」上。
 * 原色本身不参与判定（它只作填充），但混合后的底色会略微降低文字对比，必须一起验。
 */
const UNDERLAY = 0.1;
const mix = (over, under, alpha) =>
  over.map((c, i) => Math.round(c * alpha + under[i] * (1 - alpha)));

/**
 * 只记录、不判定（见 RECORD_ONLY 的说明）。数字照算，标记用 `–`。
 */
for (const [scopeName] of Object.entries(scopes)) {
  for (const [label, fg, bg] of RECORD_ONLY) {
    const a = resolve(scopeName, fg);
    const b = resolve(scopeName, bg);
    if (!a || !b) {
      failures.push(`[${scopeName}] ${label} — 令牌解析不到（${fg} / ${bg}）`);
      continue;
    }
    const r = ratio(a, b);
    const line = `  – [${scopeName}] ${label} ${r.toFixed(2)}:1（记录，不判定）`;
    recorded.push(line);
    lines.push(line);
  }
}
const MIX_PAIRS = [
  ['警告前景 warning-fg / 10% warning 底', 'warning-fg', 'warning'],
  ['成功前景 success-fg / 10% success 底', 'success-fg', 'success'],
  ['错误前景 error-fg / 10% error 底', 'error-fg', 'error'],
  ['主色前景 primary-fg / 10% info 底', 'primary-fg', 'info'],
];
for (const [scopeName] of Object.entries(scopes)) {
  const surface = resolve(scopeName, 'bg');
  for (const [label, fg, base] of MIX_PAIRS) {
    const a = resolve(scopeName, fg);
    const over = resolve(scopeName, base);
    if (!a || !over || !surface) {
      failures.push(`[${scopeName}] ${label} — 令牌解析不到（${fg} / ${base} / bg）`);
      continue;
    }
    const b = mix(over, surface, UNDERLAY);
    const r = ratio(a, b);
    if (scopeName === '亮色' && RECORDED_IN_LIGHT.has(label)) {
      const line = `  – [${scopeName}] ${label} ${r.toFixed(2)}:1（记录，不判定）`;
      recorded.push(line);
      lines.push(line);
      continue;
    }
    const ok = r >= 4.5;
    if (!ok) failures.push(`[${scopeName}] ${label} = ${r.toFixed(2)}:1 < 4.5:1`);
    lines.push(`  ${ok ? '✓' : '✗'} [${scopeName}] ${label} ${r.toFixed(2)}:1 (≥4.5)`);
  }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ failures, checked: lines.length, recorded }, null, 2));
} else {
  console.log('[check-contrast] WCAG 2.2 AA 必过组合');
  console.log(lines.join('\n'));
}

if (failures.length) {
  console.error(`\n[check-contrast] ${failures.length} 处不达标：`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `\n[check-contrast] OK — ${lines.length - recorded.length} 组合全部达标` +
  (recorded.length ? ` · ${recorded.length} 组合仅记录（见脚本 RECORD_ONLY）` : ''),
);
