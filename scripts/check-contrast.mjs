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
  ['白字 on-primary / primary', 'on-info', 'info', 4.5],
  ['白字 on-error / error', 'on-error', 'error', 4.5],
  ['控件边界 border-strong / bg', 'border-strong', 'bg', 3],
  ['控件边界 border-control / bg', 'border-control', 'bg', 3],
];

const failures = [];
const lines = [];
for (const [scopeName] of Object.entries(scopes)) {
  for (const [label, fg, bg, min] of PAIRS) {
    const a = resolve(scopeName, fg);
    const b = resolve(scopeName, bg);
    if (!a || !b) {
      failures.push(`[${scopeName}] ${label} — 令牌解析不到（${fg} / ${bg}）`);
      continue;
    }
    const r = ratio(a, b);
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
    const ok = r >= 4.5;
    if (!ok) failures.push(`[${scopeName}] ${label} = ${r.toFixed(2)}:1 < 4.5:1`);
    lines.push(`  ${ok ? '✓' : '✗'} [${scopeName}] ${label} ${r.toFixed(2)}:1 (≥4.5)`);
  }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ failures, checked: lines.length }, null, 2));
} else {
  console.log('[check-contrast] WCAG 2.2 AA 必过组合');
  console.log(lines.join('\n'));
}

if (failures.length) {
  console.error(`\n[check-contrast] ${failures.length} 处不达标：`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`\n[check-contrast] OK — ${lines.length} 组合全部达标`);
