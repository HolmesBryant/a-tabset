# ATabset (`<a-tabset>`)

`ATabset` (`<a-tabset>`) is a native custom HTML element built with standard browser APIs. Internally, it manages hidden radio inputs, `<label role="tab">` headers, and `<section role="tabpanel">` containers inside an open Shadow DOM (`slotAssignment: 'manual'`), pairing your Light DOM `slot="label"` and `slot="content"` elements by order without moving or modifying your markup structure.

Demo: [https://holmesbryant.github.io/a-tabset/](https://holmesbryant.github.io/a-tabset/)
Tests: [https://holmesbryant.github.io/a-tabset/tests/index.html](https://holmesbryant.github.io/a-tabset/tests/index.html)

---

## Why Use It?

- **Zero dependencies**: Pure ES module JavaScript (`a-tabset.js`) and CSS (`a-tabset-shadow.css`) with no build step or framework required.

- **Accessible by default**: Automatically wires `role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, `aria-controls`, `aria-labelledby`, `aria-hidden`, `aria-orientation`, and roving `tabindex`.

- **Full keyboard support**: Supports `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `Enter`, and `Space`, automatically matching the visual orientation of the tablist.

- **Clean Light DOM via manual slotting**: Keeps your slotted elements in place while dynamically watching for added, removed, or re-slotted children via `MutationObserver`.

- **Flexible layouts**: Position tabs on the left (`row`), right (`row-reverse`), top (`column`), or bottom (`column-reverse`), and control track alignment with `justify`.

- **Scroll-safe under height constraints**: Panels use `min-height: 0`, `overflow: auto`, and `contain: layout style` so fixed-height tabsets scroll internally per panel while keeping tabs visible.

- **Easy styling via Shadow Parts**: Customize tabs, panels, tracks, and active states from external CSS using `::part()`.

- **Built-in lazy loading and sanitization**: Load panel HTML on demand via `data-tabsrc` with request deduplication, automatic abort on disconnect/removal, same-origin protection, content-type validation, and HTML sanitization.

---

## How to Use It

### Installation & Setup

Import `a-tabset.min.js` as a `module` script.

```html
<script type="module" src="path/to/a-tabset.min.js"></script>
```

Or import the class in JavaScript:

```js
import ATabset from './a-tabset.js';
```

The component automatically registers itself with `customElements` regardless of how to import it.

### Slots

Add direct children to `<a-tabset>` with `slot="label"` and `slot="content"`. Labels and panels are paired sequentially by index (the first `label` pairs with the first `content`, and so on).

- **`label`**: Elements rendered inside each tab button (`<strong slot="label">Tab 1</strong>`).

- **`content`**:
  - Elements rendered inside each tab panel (`<div slot="content">Lorem ipsum...</div>`).
  - Supports the `data-tabsrc` attribute for lazy-loading external HTML (`<div slot="content" data-tabsrc="tab-a.html"></div>`.

### Attributes & Properties

The following describe both attributes and properties, meaning that you can set them via javascript (`myTabset.active = 2`) or via HTML attribute (`<a-tabset active="2">`)

When the attribute name is hyphen-ated, the property name is camelCased ie `allow-cross-origin` (attribute) becomes `allowCrossOrigin` (property).

- **`active`** (`number`)
  - default `1`
  - 1-based index of the currently active tab. Values less than `1` or non-numeric values clamp to `1`. If higher than the number of tabs, the last available tab is shown.

- **`align`** (`string`)
  - default "row"
  - Controls tablist position relative to panels and updates `aria-orientation`:
    - `"row"`: Tabs on the left, stacked vertically (`aria-orientation="vertical"`).
    - `"row-reverse"`: Tabs on the right, stacked vertically (`aria-orientation="vertical"`).
    - `"column"`: Tabs on top, laid out horizontally (`aria-orientation="horizontal"`).
    - `"column-reverse"`: Tabs on bottom, laid out horizontally (`aria-orientation="horizontal"`).

- **`justify`** (`string`)
  - default "start"
  - Controls alignment and distribution of tabs inside the tab track.
  - Valid values: `"start"`, `"end"`, `"center"`, `"stretch"`, `"space-around"`, `"space-between"`, `"space-evenly"`.

- **`no-sanitize`** (boolean)
  - default `false`)
  - HTML sanitization is enabled by default for `data-tabsrc` responses. Add the `no-sanitize` attribute (or set `el.noSanitize = true`) to insert raw HTML via `innerHTML`.

- **`allow-cross-origin`** (boolean)
  - default `false`
  - By default, `data-tabsrc` only fetches from the same origin. Add `allow-cross-origin` (or set `el.allowCrossOrigin = true`) to permit cross-origin requests.

- **`sanitizeOptions`** (property only, `object | null`)
- default `null`)
- Optional configuration object passed to `new window.Sanitizer(options)` or `DOMPurify.sanitize()`.

### Keyboard Navigation

- **Vertical tabs (`align="row"` or `"row-reverse"`)**:
  - `ArrowDown`: Move to the next tab (wraps to first).
  - `ArrowUp`: Move to the previous tab (wraps to last).

- **Horizontal tabs (`align="column"` or `"column-reverse"`)**:
  - `ArrowRight`: Move to the next tab (wraps to first).
  - `ArrowLeft`: Move to the previous tab (wraps to last).

- **All orientations**:
  - `Home`: Jump to the first tab.
  - `End`: Jump to the last tab.
  - `Enter` or `Space`: Activate the currently focused tab.

### Theming

Since your `slot="label` and `slot="content"` elements stay in the light DOM, you can style them normally.

If you must style elements in the shadow DOM, use `::part()` selectors.

There is a `a-tabset.css` file in the `dist` folder which provides a good starting point.

- `::part(tabs)` — The `<nav role="tablist">` container holding the tab labels.
- `::part(panels)` — The grid container holding all tab panels.
- `::part(tab)` — Every `<label role="tab">` button.
- `::part(panel)` — Every `<section role="tabpanel">` container.
- `::part(active)` — Applied to both the active tab and active panel. Combine parts for targeted styling, such as `::part(tab active)` or `::part(panel active)`.

### Lazy Loading (`data-tabsrc`) & Security

When a `slot="content"` element has a `data-tabsrc` attribute:

- Content is fetched only when that tab becomes active.

- Successfully loaded URLs are cached in `data-loaded-src`, preventing duplicate fetches when revisiting the tab.

- Only `http:` and `https:` URLs returning `text/html` or `text/plain` (or an empty `Content-Type`) are accepted.

- In-flight fetches are automatically aborted if the panel is removed or `<a-tabset>` disconnects from the DOM.

- When sanitization is enabled (`noSanitize === false`), `ATabset` uses native `window.Sanitizer` (`elem.setHTML()`), falls back to `globalThis.DOMPurify` if loaded, and otherwise safely inserts content as plain `textContent` with a console warning.

---

## Examples

### Basic Horizontal Tabset

```html
<script type="module" src="./a-tabset.min.js"></script>

<a-tabset>
  <span slot="label">Overview</span>
  <div slot="content">
    <h2>Overview</h2>
    <p>General information about the project.</p>
  </div>

  <span slot="label">Details</span>
  <div slot="content">
    <h2>Details</h2>
    <p>Technical specifications and notes.</p>
  </div>

  <span slot="label">FAQ</span>
  <div slot="content">
    <h2>FAQ</h2>
    <p>Answers to common questions.</p>
  </div>
</a-tabset>
```

### Vertical Tabs with Stretched Labels

```html
<a-tabset align="column" justify="stretch" active="2">
  <span slot="label">Profile</span>
  <div slot="content">Profile settings content.</div>

  <span slot="label">Billing</span>
  <div slot="content">Billing history and invoices.</div>

  <span slot="label">Security</span>
  <div slot="content">Password and two-factor authentication.</div>
</a-tabset>
```

### Custom Styling with `::part()` and Constrained Height

```html
<style>
  a-tabset.card-tabs {
    height: 260px;
    border: 1px solid #d0d7de;
    border-radius: 8px;
    overflow: hidden;
    font-family: system-ui, sans-serif;
  }

  a-tabset.card-tabs::part(tabs) {
    background: #f6f8fa;
    border-bottom: 1px solid #d0d7de;
    gap: 0.25rem;
    padding: 0.5rem 0.5rem 0;
  }

  a-tabset.card-tabs::part(tab) {
    padding: 0.5rem 1rem;
    cursor: pointer;
    border-radius: 6px 6px 0 0;
    color: #57606a;
  }

  a-tabset.card-tabs::part(tab active) {
    background: #ffffff;
    color: #0969da;
    font-weight: 600;
    border: 1px solid #d0d7de;
    border-bottom-color: transparent;
  }

  a-tabset.card-tabs::part(panel) {
    padding: 1rem;
  }
</style>

<a-tabset class="card-tabs" align="column">
  <span slot="label">Notes</span>
  <div slot="content">
    <p>Long content inside this panel will scroll independently without scrolling the tab bar.</p>
  </div>

  <span slot="label">Changelog</span>
  <div slot="content">
    <p>Version 4.0 release notes.</p>
  </div>
</a-tabset>
```

### Lazy Loading External HTML with `data-tabsrc`

```html
<!-- Uses DOMPurify or native Sanitizer if available -->
<a-tabset id="docs-tabs" align="column">
  <span slot="label">Intro</span>
  <div slot="content">Static introductory content.</div>

  <span slot="label">API Guide</span>
  <div slot="content" data-tabsrc="/partials/api-guide.html">Loading...</div>

  <span slot="label">Remote Snippet</span>
  <div slot="content" data-tabsrc="/partials/examples.html">Loading...</div>
</a-tabset>

<script type="module">
  const tabs = document.getElementById('docs-tabs');
  tabs.sanitizeOptions = {
    FORBID_TAGS: ['script', 'iframe']
  };
</script>
```

If you are fetching trusted HTML and do not need sanitization, or if you need cross-origin requests:

```html
<a-tabset no-sanitize allow-cross-origin>
  <span slot="label">Trusted External</span>
  <div slot="content" data-tabsrc="https://trusted.example.com/widget.html"></div>
</a-tabset>
```

### Programmatic Control & Dynamic Tabs

```js
const tabset = document.querySelector('a-tabset');

// Switch active tab and layout orientation
tabset.align = 'column-reverse';
tabset.justify = 'center';
tabset.active = 2;

// Dynamically add a new tab (automatically synced via MutationObserver)
const newLabel = document.createElement('span');
newLabel.slot = 'label';
newLabel.textContent = 'Dynamic Tab';

const newContent = document.createElement('div');
newContent.slot = 'content';
newContent.textContent = 'Added dynamically at runtime.';

tabset.append(newLabel, newContent);
```

---

## Browser Requirements

- Custom Elements v1 & Shadow DOM v1 with Manual Slot Assignment (`slotAssignment: 'manual'`)
- ES Modules
- `AbortController` and `MutationObserver`

---

## Changelog
* v4 - Complete rewrite breaking backward compatibility.

* v3.5 Changed `src` attribute (for loading external file) to `data-tabsrc`

* v3.0
  - Refactored for better efficiency
  - Added ability to add/remove tabs dynamically

* v2.0
  - Made all content the same height as the tallest container.
  - Added several css custom properties.
  - Setting the height on the a-tabset element itself works better.
  - Tabs are now sticky.
  - You can now switch tabs with arrow keys.

* v1.2 - Added (css) z-index to content containers.

* v1.1 - Added ability to import html file into tab contents instead of embedding the html.

* v1.0 - WooHoo!

---

## License

GPL-3.0 — Author: [Holmes Bryant](https://github.com/HolmesBryant)
