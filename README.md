# A-Tabset Web Component

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](https://www.gnu.org/licenses/gpl-3.0).

Renders a tabset

Demo: [https://holmesbryant.github.io/bueno-carousel/](https://holmesbryant.github.io/a-tabset/)

## Changelog

* v1.1 - Added ability to import html file into tab contents instead of embedding the html.
* v1.0 - initial commit

## Usage

    <head>
      <script type="module" src="a-tabset.min.js"></script>
    </head>
    <body>
      <a-tabset>
        <strong slot="title">Tab One</strong>
        <div slot="content">
        	<p>Tab one content...</p>
        </div>
        <strong slot="title">Tab Two</strong>
        <div slot="content">
        	<p>Tab Two content...</p>
        </div>
        <strong slot="title">Tab Three</strong>
        <div slot="content">
        	<p>Tab Three content...</p>
        </div>
      </a-tabset>
    </body>


## Attributes

* **justify** ( default: "stretch" )
    - Acceptable values: "stretch", "start", "end", "center", "space-around", "space-between"
    - How to justify the tab titles

## CSS Variables

These css variables affect the appearance and/or behavior of the component. For more information, please see <a href="https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties" target="_blank">Using CSS Custom Variables</a>

    //example
    <style>

    </style>


## Slots

### title

When you assign an element to this slot, it appears in a tab in the tabset

    <a-tabset>
      <strong slot="title">Tab One</strong>
      ...
      <strong slot="title">Tab Two</strong>
      ...

### content

When you assign an element to this slot, it appears in the content pane assigned to the tab whose slot immediately preceeds this element.

    <a-tabset>
      <strong slot="title">Tab One</strong>
      <div slot="content">
        Content assigned to Tab One
      </div>
      <strong slot="title">Tab Two</strong>
      <div slot="content">
        Content assigned to Tab Two
      </div>
    </a-tabset>

## Styling the Shadow DOM

Since slides and controls remain in the light DOM, they can be styled using normal css techniques. However, in special cases, you may wish to add styling to elements in the shadow DOM. In that case you can use the css selectors:

*   bueno-carousel::part(container) : Contains the panel holding the slides and the controls.
*   bueno-carousel::part(panel) : The element that holds the cards.
*   bueno-carousel::part(card) : The element that wraps each slide.
*   bueno-carousel::part(controls) : The element that contains the carousel controls.


The shadow root looks like this:

    <div id="container" part="container">
      <div id="panel" part="panel">
        <div id="carda" part="card">
          <slot name="carda"></slot>
        </div>
        <div id="cardb" part="card">
          <slot name="cardb"></slot>
        </div>
      </div>
      <div id="controls" part="controls">
        <slot name="controls"></slot>
      </div>
    </div>


### Important! Do not manually assign slides to the "carda" or "cardb" slots. That is done automatically.

