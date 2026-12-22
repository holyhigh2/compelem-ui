# compelem-ui

A Web Components UI library built on [compelem](https://www.npmjs.com/package/compelem), [myfx](https://www.npmjs.com/package/myfx) and [uiik](https://www.npmjs.com/package/uiik). 118 components, Shadow DOM encapsulated, no framework runtime required.

## Features

- **Web Components** — every component is a custom element; works with React / Vue / Svelte / plain HTML.
- **118 components** — data display (`ce-table`, `ce-tree`, `ce-card-grid`, `ce-editable` …), form (`ce-tree-picker`, `ce-cascader`, `ce-upload`), navigation (`ce-steps`, `ce-breadcrumb`), overlays, feedback, layout.
- **Per-component entries** — `import 'compelem-ui/ce-button'` loads only that component (~9 KB gzip).
- **Themeable** — one CSS file of design tokens (`--ce-color-*`, `--ce-round-*`, `--ce-font-*`) drives all components.

## Install

```bash
npm install compelem-ui
```

Peer dependencies (must be resolvable by your app): `compelem`, `myfx`, `uiik`.
`exceljs` is **not** a dependency of this package at all — Excel export lives in the separate plugin [`compelem-ui-table-excel`](https://www.npmjs.com/package/compelem-ui-table-excel). `compelem-router` is also undeclared: `ce-card` and `ce-breadcrumb` `to` navigation loads it dynamically and preserves native link behavior when absent.

| Package | Range |
|---|---|
| `compelem` | `>=0.30.0-beta.16 <0.31.0` |
| `myfx` | `>=2.0.0` |
| `uiik` | `^1.5.0` |

## Table data, for exporters

`ce-table` owns no export code. It exposes the queries an exporter needs:

```ts
table.getRenderColumns()   // visible columns
table.getColumn(prop)      // any registered column (incl. hidden)
table.getColumnPath(prop)  // [leaf, parent group, ...] — multi-level headers
table.getColumnStats(prop) // footer stats: { label, metric, fn, value }
table.getData()            // rows
table.getSpanData()        // merged regions
table.getNotes()           // cell notes
```

Any format (xlsx, CSV, PDF) is a separate package consuming those — see
[`compelem-ui-table-excel`](https://www.npmjs.com/package/compelem-ui-table-excel) for a working one:

```ts
import { exportTableExcel } from 'compelem-ui-table-excel'
await exportTableExcel(table, { fileName: '库存明细' })
```

## Usage

### Recommended: per-component entry

Importing a component subpath **registers its tag** as a side effect — no extra call needed. Subpath entries are self-sufficient: if a component renders other `ce-*` tags internally (e.g. `ce-transfer` → `ce-checkbox`, `ce-table` → `ce-menu`), those entries are pulled in and registered too.

```js
import 'compelem-ui/index.css'   // design tokens + reset
import 'compelem-ui/theme'       // default shadow-root stylesheets
import 'compelem-ui/ce-button'   // registers <ce-button>

document.body.innerHTML = '<ce-button appearance="primary">Click</ce-button>'
```

Get the class if you need to extend it:

```js
import { Button } from 'compelem-ui/ce-button'
```

### Auto-import in an HTML entry

`compelem-ui/resolver` maps the `ce-*` tags used in an HTML entry to their self-registering subpath imports, so you don't hand-maintain an import list:

```ts
// vite.config.ts
import { compelemUi } from 'compelem-ui/resolver'

export default {
  plugins: [compelemUi()] // injects `import 'compelem-ui/ce-<tag>'` for every used tag
}
```

It only handles HTML entries (`transformIndexHtml`). Vue / Svelte / JSX templates are compiled by their own compilers, so import the subpaths (or `compelem-ui/all`) in the app entry instead.

### Register everything at once

`compelem-ui/all` exports every class and registers all 118 tags as a side effect, following the same import-and-register rule as the per-component subpaths. It is a single file and is not tree-shakable — use it for quick integration or local debugging:

```js
import 'compelem-ui/index.css'
import 'compelem-ui/theme'
import 'compelem-ui/all'
```

`compelem-ui/register` points to the same file and remains available as a backwards-compatible alias.

For production, prefer per-component entries so only the components you use are shipped.

### Root entry

```js
import { Button } from 'compelem-ui'
```

The root entry exports every class but **does not register any tag**. Call `defineComponents()` (or `defineComponentsSubset([...])`) from `compelem` once after importing the classes you use. The root entry re-exports all icon factories, so importing it registers all built-in icons; for minimal icon output, use per-component and per-icon subpaths instead. Global default styles are now explicit: `import 'compelem-ui/theme'`.

### Icons

Importing an icon subpath registers that icon automatically, so string references work without calling `registerIcons`:

```js
import { Search } from 'compelem-ui/icons/Search'
// <ce-icon svg="c-svg-search"> now renders
```

For string references to many icons at once, `import 'compelem-ui/icons/all'` registers the full set. Component subpaths (`compelem-ui/ce-*`) only import and register the individual icons they use.

### Importing from a path

| Path | Contents |
|---|---|
| `compelem-ui` | all classes + helpers (no registration) |
| `compelem-ui/all` | all classes + registers all tags (single file, not tree-shakable) |
| `compelem-ui/register` | backwards-compatible alias of `compelem-ui/all` |
| `compelem-ui/theme` | sets compelem default stylesheets (reset + appearance) |
| `compelem-ui/ce-<tag>` | one component + registers it, plus the entries of `ce-*` tags it renders internally |
| `compelem-ui/icons` | all built-in SVG icon factories + `IconMap` (loading it registers every icon) |
| `compelem-ui/icons/<Name>` | one built-in icon factory, auto-registered on import (e.g. `import { Search } from 'compelem-ui/icons/Search'` makes `<ce-icon svg="c-svg-search">` work with no `registerIcons` call) |
| `compelem-ui/icons/all` | registers every built-in icon so `<ce-icon svg="…">` string references work out of the box (all icons end up in your bundle) |
| `compelem-ui/locale` | built-in text (`zh-CN` by default); `setLocale(name, overrides?)` switches language or overrides messages |
| `compelem-ui/resolver` | build-time helper: `ce-*` tag → subpath import (Vite plugin) |
| `compelem-ui/index.css` | design tokens, reset, base styles |

## Theming

Import both `index.css` (tokens + reset for light DOM) and `theme` (default stylesheets injected into shadow roots):

```js
import 'compelem-ui/index.css'
import 'compelem-ui/theme'
```

All visual tokens are CSS custom properties on `:root`. Override them after importing `index.css`:

```css
:root {
  --ce-color-primary: rgb(37 99 235);
  --ce-color-primary-rgb: 37 99 235; /* 透明叠加用：rgb(var(--ce-color-primary-rgb) / .2) */
  --ce-round-md: 8px;
  --ce-font-family: 'Inter', system-ui, sans-serif;
}
```

Every color ships as a pair: `--ce-color-<name>` (full color) and `--ce-color-<name>-rgb` (space-separated channels). Keep both in sync when overriding.

For the full token map, component-by-component typography/spacing rules, the 14/16px density contract and the flat surface model, see [docs/design-rules.md](docs/design-rules.md) (v2). The same rules are enforced by `npm run check`.

Extra stylesheets (including CSS font-based icon sets) can be swapped at runtime:

```js
import { createStyles } from 'compelem-ui'

// Injected into every component shadow root; each call replaces the previous list
createStyles([elementUiIconCss, '.my-extra-css{}'])
```

## Development

```bash
npm install
npm run build:lib   # production build → dist/
npm run build:debug # unminified + sourcemap build → dist-debug/
npm run typecheck   # tsc --noEmit
npm test            # vitest
npm run test:coverage
npm run gen            # regenerate the tag/event type map
npm run check          # validate generated types + contracts/fonts/colors
npm run verify:pkg     # verify dist targets / d.ts after a build
```

All source-derived generators live in `scripts/gen.mjs`, all contract and debt checks in `scripts/check.mjs`.
Component entry sources are generated into ignored `.generated/entries` by `npm run build:lib`; they are not committed or shipped. Published `ce-*` subpaths use one wildcard `exports` rule, so adding a component does not rewrite `package.json`.
For a single step, pass the target directly, e.g. `node scripts/gen.mjs types`,
`node scripts/check.mjs fonts`, `node scripts/gen.mjs types --check`.

### Build output (`dist/`)

- `compelem-ui.es.js` — root entry (re-exports only)
- `ce-<tag>.es.js` — 118 per-component self-registering entries
- `icons.es.js` — all icon factories + `IconMap`
- `icons/all.es.js`, `icons/<Name>.es.js` — full-set and single auto-registering icon entries
- `index.css` — design tokens + reset (must be imported explicitly)
- `index.d.ts`, `entries/ce-<tag>.d.ts` — TypeScript declarations
- `*.js` chunks — shared implementation, hashed by content

### Publishing

```bash
npm run check
npm run test:coverage
npm run build:lib
npm run verify:pkg
npm publish   # prepublishOnly re-runs the full gate
```

## License

MIT
