# ATabset

A lightweight, accessible, and versatile Web Component for rendering tabbed interfaces. ATabset uses standard HTML Slots, allowing you to maintain semantic markup while providing robust layout options, lazy loading, and keyboard navigation.

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](https://www.gnu.org/licenses/gpl-3.0).

Demo: [https://holmesbryant.github.io/a-tabset/](https://holmesbryant.github.io/a-tabset/)

## Features

* **Generic Slots:** Use any HTML element for titles or content.

* **Flexible Layouts:** Supports horizontal (row) and vertical (column) alignments, including reverse directions.

* **Justification Control:** Easily align tabs (start, center, end, stretch, space-between).

* **Accessible:** Full keyboard navigation (Arrows, Home, End) and automatic ARIA role management.

* **Lazy Loading:** Native support for fetching external content via the src attribute.

* **Security:** Optional HTML sanitization for remote content (via DOMPurify).

* **Customizable:** Theming via CSS Variables.

## Changelog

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

* v1.0 - initial commit


## Installation

Save the component file (e.g., a-tabset.min.js) to your project.

### Via Script Tag

You must include the `type="module"` attribute.

```html
<script type="module" src="./path/to/ATabset.js"></script>
```

### Via ES Import

```javaScript
import './path/to/a-tabset.min.js';
```

### Basic Usage
The component relies on two specific slots:

* **title** for the tab button

* **content** for the panel body.

**The order matters:** the first title corresponds to the first content, and so on.

```html
<a-tabset>
  <!-- Pair 1 -->
  <span slot="title">Home</span>
  <div slot="content">
    <h3>Welcome</h3>
    <p>This is the home tab content.</p>
  </div>

  <!-- Pair 2 -->
  <span slot="title">Profile</span>
  <div slot="content">
    <h3>User Profile</h3>
    <p>User details go here.</p>
  </div>
</a-tabset>
```

### API Reference

#### Attributes

| Attribute | Type    | Default | Description |
| :-------- | :------ | :------ | :---------- |
| active    | number  | 1       | The index of the currently active tab (1-based).  |
| align     | string  | "row"   | Layout orientation. Options: row, column, row-reverse, column-reverse.  |
| justify   | string  | "start" | Tab button alignment. Options: start, center, end, stretch, space-between, space-around. |
| sanitize  | boolean | false   | If present, sanitizes content loaded via src using DOMPurify. |
| dompurify | string  | CDN URL | Custom URL to load the DOMPurify library from if sanitize is enabled.  |

#### Properties

All attributes above have corresponding JavaScript properties:

```javaScript
const tabs = document.querySelector('a-tabset');

// Change active tab to the 2nd one
tabs.active = 2;

// Change alignment programmatically
tabs.align = 'column';
```

### Styling

The component exposes several CSS variables for easy theming without breaking Shadow DOM encapsulation.

```css
a-tabset {
  /* Colors */
  --atabset-accent-color: dodgerblue;       /* :hover/:active tab highlight */
  --atabset-accent-text: white;             /* :hover/:active; tab text color */
  --atabset-text-color: #333;               /* Default text color */
  --atabset-border-color: hsl(38, 15%, 86%);/* Border color */

  /* Backgrounds */
  --atabset-bg1-color: hsl(40, 23%, 95%);   /* Tab Track Background */
  --atabset-bg2-color: hsl(40, 17%, 90%);   /* Inactive Tab Background */
  --atabset-bg3-color: hsl(38, 15%, 86%);   /* Active Tab / Content Background */

  /* Spacing & Radius */
  --atabset-tab-padding: .5rem 1rem;
  --atabset-content-padding: 1rem;
  --atabset-tab-radius: 5px 5px 0 0;
  --atabset-content-radius: 0 0 10px 10px;

  /* Transitions */
  --atabset-transition: all .25s;
}
```

### Advanced Features

#### Lazy Loading Content

You can load tab content dynamically by adding a src attribute to the element in the content slot. The content is fetched only when the tab is activated for the first time.

```html
<a-tabset>
  <span slot="title">Static Tab</span>
  <div slot="content">I am here immediately.</div>

  <span slot="title">Dynamic Tab</span>
  <!-- Content will be fetched from /api/profile-partial.html on click -->
  <div slot="content" src="/api/profile-partial.html">
    Loading...
  </div>
</a-tabset>
```

#### HTML Sanitization

If you are loading untrusted content via src, you can enable sanitization. This will lazy-load the DOMPurify library and clean the HTML before injecting it.

```html
<a-tabset sanitize>
  <span slot="title">External Data</span>
  <div slot="content" src="https://external-source.com/data">...</div>
</a-tabset>
```

### Layout Examples

#### Vertical Tabs (Left aligned)

```html
<a-tabset align="column">...</a-tabset>
```

#### Stretched Tabs (Fill width)

```html
<a-tabset justify="stretch">...</a-tabset>
```

### Accessibility

* **Roles:** Automatically assigns role="tab" to titles and role="tabpanel" to content.

* **Focus Management:** Handles tabindex to ensure only the active tab is in the tab sequence.

* **Keyboard Navigation:**

  - Left / Right Arrows: Move focus between tabs (wraps around).
  - Up / Down Arrows: Move focus in vertical layouts.
  - Home: Jump to first tab.
  - End: Jump to last tab.
