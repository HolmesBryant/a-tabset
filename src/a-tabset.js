/**
 * @file A custom HTML element that creates a tabbed interface.
 * @author Holmes Bryant <https://github.com/HolmesBryant>
 * @version 3.0
 * @license MIT
 */

/**
 * A custom HTML element that renders a set of tabs and content panels.
 *
 * @class ATabset
 * @extends {HTMLElement}
 *
 * @property {number} active - The index of the currently active tab (1-based).
 * @property {'row'|'row-reverse'|'column'|'column-reverse'} align - The alignment of the tabs relative to the content. Defaults to 'row'.
 * @property {'stretch'|'start'|'center'|'end'|'space-between'|'space-around'} justify - The justification of the tabs within the tab bar. Defaults to 'stretch'.
 * @property {boolean} sanitize - Whether to sanitize dynamically loaded HTML content. Defaults to false.
 *
 * @cssprop [--bg1-color=hsl(45, 40%, 98.039%)] - Background color for active tabs and content.
 * @cssprop [--bg2-color=hsl(40, 23.077%, 94.902%)] - Background color for the tab bar.
 * @cssprop [--bg3-color=hsl(40, 17.647%, 90%)] - Background color for inactive tabs.
 * @cssprop [--bg4-color=hsl(38.182, 15.068%, 85.686%)] - Hover background color for tabs.
 * @cssprop [--border-color=hsl(40, 17.647%, 83.333%)] - Border color for the component.
 * @cssprop [--text-color=hsl(36, 8.8757%, 33.137%)] - Text color for the component.
 * @cssprop [--tab-radius=5px] - Border radius for the tabs.
 * @cssprop [--content-radius=20% 0] - Border radius for the content pane.
 * @cssprop [--tab-padding=.25rem] - Padding for the tabs.
 * @cssprop [--content-padding=5% 1rem 1rem 5%] - Padding for the content pane.
 * @cssprop [--transition=all .25s] - CSS transition for various properties.
 *
 * @slot title - Holds the elements to be used as tab titles.
 * @slot content - Holds the elements to be used as tab content panels.
 *
 * @example
 * <a-tabset active="2" align="column">
 *   <h2 slot="title">Tab 1</h2>
 *   <div slot="content">Content for the first tab.</div>
 *   <h2 slot="title">Tab 2</h2>
 *   <div slot="content">Content for the second tab.</div>
 * </a-tabset>
 */
class ATabset extends HTMLElement {
  // Attributes

  /** @private @type {number} */
  #active = 1;

  /** @private @type {string} */
  #align = "row";

  /** @private @type {string} */
  #justify = "stretch";

  /** @private @type {boolean} */
  #sanitize = false;

  // Private Properties

  /** @private @type {NodeListOf<HTMLElement>} */
  #tabs;

  /** @private @type {HTMLElement} */
  #tabPane;

  /** @private @type {HTMLElement} */
  #contentPane;

  /** @private @static @type {Promise<DOMPurify>} */
  static #domPurifyPromise;

  // Public Properties

  css = {
    bg1Color: function() { getComputedStyle(this).getPropertyValue('--bg1-color')}
  }

  /**
   * The URL to load the DOMPurify library from.
   * @type {string}
   */
  static domPurifyUrl = "https://cdn.jsdelivr.net/npm/dompurify@3.1.5/dist/purify.es.mjs";

  /**
   * An array of attribute names to observe for changes.
   * @type {string[]}
   */
  static observedAttributes = ['active', 'align', 'justify', 'sanitize'];

  /**
   * The HTML template for the component's shadow DOM.
   * @type {HTMLTemplateElement}
   */
  static template = document.createElement('template');
  static {
    this.template.innerHTML = `
    <style>
      :host {
        --bg1-color: hsl(45, 40%, 98.039%);
        --bg2-color: hsl(40, 23.077%, 94.902%);
        --bg3-color: hsl(40, 17.647%, 90%);
        --bg4-color: hsl(38.182, 15.068%, 85.686%);
        --border-color: hsl(40, 17.647%, 83.333%);
        --text-color: hsl(36, 8.8757%, 33.137%);
        --tab-radius: 5px;
        --content-radius: 0 0 10px 10px;
        --tab-padding: .25rem;
        --content-padding: 1rem;
        --transition: all .25s;

        display: block;
        height: 100%;
        overflow: hidden;
      }

      @media (prefers-color-scheme: dark) {
        :host {
          --bg1-color: rgb(20, 20, 20);
          --bg2-color: rgb(40,40,40);
          --bg3-color: rgb(60, 60, 60);
          --bg4-color:  rgb(80, 80, 80);
          --border-color: dimgray;
          --text-color: snow;
        }
      }

        /*---------------*/
       /**** Borders ****/
      /*---------------*/

      #tabs li {
        border-style: solid;
        border-color: var(--border-color);
        border-radius: var(--tab-radius);
      }

      :host(:not([align])) #tabs li,
      :host([align="row"]) #tabs li {
        border-width: 1px 1px 0 1px;
        border-bottom-right-radius: 0;
        border-bottom-left-radius: 0;
      }

      :host([align="row-reverse"]) #tabs li {
        border-width: 0 1px 1px 1px;
        border-top-right-radius: 0;
        border-top-left-radius: 0;
      }

      :host([align="column"]) #tabs li {
        border-width: 1px 0 1px 1px;
        border-top-right-radius: 0;
        border-bottom-right-radius: 0;
      }

      :host([align="column-reverse"]) #tabs li {
        border-width: 1px 1px 1px 0;
        border-top-left-radius: 0;
        border-bottom-left-radius: 0;
      }

      #content-pane {
        border: 1px solid var(--border-color);
        border-radius: var(--content-radius);
      }

        /*-------------------*/
       /**** Backgrounds ****/
      /*-------------------*/

      #tabs
      { background: var(--bg2-color); }

      #tabs li
      { background: var(--bg3-color); }

      #tabs li[active],
      #content-pane > section[active]
      { background: var(--bg4-color) }

      #tabs li:not([active]):hover
      { background: var(--accent-color) }

        /*------------*/
       /**** Text ****/
      /*------------*/


        /*------------*/
       /**** Misc ****/
      /*------------*/

      .initial-slots { display: none; }

      #wrapper {
        display: flex;
        flex: 1;
        height: inherit;
        min-height: 0;
      }

      #tabs {
        display: flex;
        flex-shrink: 0;
        list-style: none;
        margin: 0;
        padding: 0;
        position: sticky;
        top: 0;
        z-index: 1;
      }

      #tabs li {
        align-items: center;
        box-sizing: border-box;
        cursor: pointer;
        display: flex;
        justify-content: center;
        padding: var(--tab-padding);
        transition: var(--transition);
      }

      #content-pane {
        display: grid;
        flex-grow: 1;
        position: relative;
        overflow-x: hidden;
        overflow-y: auto;
        z-index: 0;
      }

       #content-pane > section {
        box-sizing: border-box;
        grid-area: 1 / 1;
        padding: var(--content-padding);
        opacity: 0;
        visibility: hidden;
        transition: var(--transition);
      }

      #content-pane > section[active] {
        visibility: visible;
        opacity: 1;
        z-index: 1;
      }

      /**** Rows ****/

      :host(:not([align])) #wrapper,
      :host([align="row"]) #wrapper
      { flex-direction: column; }

      :host(:not([align])) #tabs li,
      :host([align="row"]) #tabs li
      { margin-right: -1px; }

      :host(:not([align])) #tabs li[active],
      :host([align="row"]) #tabs li[active]
      { margin-bottom: -1px; }

      :host([align="row-reverse"]) #wrapper
      { flex-direction: column-reverse; }

      :host([align="row-reverse"]) #tabs li
      { margin-right: -1px; }

      :host([align="row-reverse"]) #tabs li[active]
      { margin-top: -1px; }

      :host([align="row-reverse"]) #tabs {
        top: auto;
        bottom: 0;
      }

      /**** Columns ****/

      :host([align="column"]) #wrapper
      { flex-direction: row; }

      :host([align="column"]) #tabs
      { flex-direction: column; }

      :host([align="column"]) #tabs li
      { margin-bottom: -1px; }

      :host([align="column"]) #tabs li[active]
      { margin-right: -1px; }

      :host([align="column-reverse"]) #wrapper
      { flex-direction: row-reverse; }

      :host([align="column-reverse"]) #tabs
      { flex-direction: column; }

      :host([align="column-reverse"]) #tabs li {
        margin-bottom: -1px;
        margin-left: -1px;
      }

      /**** Justify ****/

      :host([justify="center"]) #tabs
      { justify-content: center; }

      :host([justify="end"]) #tabs
      { justify-content: flex-end; }

      :host([justify="stretch"]) #tabs li
      { flex-grow: 1; }

      :host([justify="space-between"]) #tabs
      { justify-content: space-between; }

      :host([justify="space-around"]) #tabs
      { justify-content: space-around; }
    </style>

    <div id="wrapper" part="wrapper">
      <menu id="tabs" role="tablist" part="tablist"></menu>
      <div id="content-pane" role="tabpanels" part="tabpanels"></div>
    </div>
    <div class="initial-slots">
      <slot name="title"></slot>
      <slot name="content"></slot>
    </div>
    `;
  }

  // Lifecycle

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  /**
   * Called when an observed attribute has been added, removed, or changed.
   * @param {string} attr - The name of the attribute.
   * @param {string|null} oldval - The old value of the attribute.
   * @param {string|null} newval - The new value of the attribute.
   * @private
   */
  attributeChangedCallback(attr, oldval, newval) {
    if (oldval === newval) return;
    switch (attr) {
      case 'active':
        newval = +newval;
        this.#active = newval;
        this.#updateActive(oldval, newval);
        break;
      case 'align':
        this.#align = newval;
        break;
      case 'justify':
        this.#justify = newval;
        break;
      case 'sanitize':
        newval = newval !== false && newval !== 'false';
        this.#sanitize = newval;
    }

    if (window.abind) abind.update(this, attr, newval);
  }

  /**
   * Called when the element is inserted into a document.
   * @private
   */
  connectedCallback() {
    this.shadowRoot.append(ATabset.template.content.cloneNode(true));
    this.#tabPane = this.shadowRoot.querySelector('#tabs');
    this.#contentPane = this.shadowRoot.querySelector('#content-pane');

    this.#handleSlots();
    this.#tabs = this.shadowRoot.querySelectorAll('#tabs li');
    this.#updateActive(null, this.active);

    this.#tabPane.addEventListener('click', this.#onTabClick.bind(this));
    this.#tabPane.addEventListener('keydown', this.#onKeyDown.bind(this));
  }

  // Private Methods

  /**
   * Processes the initial title and content slots to create the tab structure.
   * @private
   */
  #handleSlots() {
    const titleSlot = this.shadowRoot.querySelector('slot[name="title"]');
    const contentSlot = this.shadowRoot.querySelector('slot[name="content"]');

    titleSlot.assignedElements().forEach((title, index) => {
      const newSlotName = `title-${index}`;
      title.slot = newSlotName;
      const li = document.createElement('li');
      li.id = newSlotName;
      li.dataset.index = index + 1;
      li.setAttribute('role', 'tab');
      li.setAttribute('tabindex', -1);
      const newSlot = document.createElement('slot');
      newSlot.name = newSlotName;
      li.appendChild(newSlot);
      this.#tabPane.appendChild(li);
    });

    contentSlot.assignedElements().forEach((content, index) => {
      const newSlotName = `content-${index}`;
      content.slot = newSlotName;
      const section = document.createElement('section');
      section.setAttribute('role', 'tabpanel');
      section.setAttribute('aria-labelledby', `title-${index+1}`);
      const newSlot = document.createElement('slot');
      newSlot.name = newSlotName;
      section.appendChild(newSlot);
      this.#contentPane.appendChild(section);
    });
  }

  /**
   * Handles keyboard navigation for the tabs (arrow keys, Home, End).
   * @param {KeyboardEvent} event - The keyboard event.
   * @private
   */
  #onKeyDown(event) {
    if (!this.#tabs || this.#tabs.length === 0) return;

    const activeIndex = this.active - 1;
    let newIndex = activeIndex;

    const isVertical = this.align === 'column' || this.align === 'column-reverse';
    const isHorizontal = !isVertical;
    const numTabs = this.#tabs.length;

    if (event.key === 'ArrowRight' && isHorizontal) {
      newIndex = (activeIndex + 1) % numTabs;
    } else if (event.key === 'ArrowLeft' && isHorizontal) {
      newIndex = (activeIndex - 1 + numTabs) % numTabs;
    } else if (event.key === 'ArrowDown' && isVertical) {
      newIndex = (activeIndex + 1) % numTabs;
    } else if (event.key === 'ArrowUp' && isVertical) {
      newIndex = (activeIndex - 1 + numTabs) % numTabs;
    } else if (event.key === 'Home') {
      newIndex = 0;
    } else if (event.key === 'End') {
      newIndex = numTabs - 1;
    } else {
      return;
    }

    event.preventDefault();
    this.#tabs[newIndex].focus();
    this.active = newIndex + 1;
  }

  /**
   * Handles click events on the tabs to change the active tab.
   * @param {MouseEvent} event - The click event.
   * @private
   */
  #onTabClick(event) {
    const path = event.composedPath();
    const li = path.find(element =>
      element.parentElement === this.#tabPane && element.hasAttribute('data-index')
    );
    if (li) { this.active = li.dataset.index; }
  }

  /**
   * Updates the active tab and content panel. Fetches remote content if necessary.
   * @param {string|null} oldval - The previous active tab index.
   * @param {string|null} newval - The new active tab index.
   * @private
   */
  async #updateActive(oldval, newval) {
    oldval = oldval || 1;

    if (!this.#tabs) return;

    const sections = Array.from(this.#contentPane.children);
    const oldIndex = parseInt(oldval, 10) - 1;
    const newIndex = parseInt(newval, 10) - 1;

    // Deactivate the old tab and content
    if (oldIndex >= 0 && this.#tabs[oldIndex]) {
      this.#tabs[oldIndex].removeAttribute('active');
      this.#tabs[oldIndex].setAttribute('tabindex', '-1');
      sections[oldIndex].removeAttribute('active');
    }

    // Activate the new tab and content
    if (newIndex >= 0 && this.#tabs[newIndex]) {
      this.#tabs[newIndex].setAttribute('active', '');
      this.#tabs[newIndex].setAttribute('tabindex', '0');

      const activeSection = sections[newIndex];
      activeSection.setAttribute('active', '');
      const activeContent = activeSection.querySelector('slot')?.assignedElements()[0];
      if (!activeContent) return;

      const src = activeContent.getAttribute('src');
      if (src && !activeContent.dataset.loaded) {
        try {
          const response = await fetch(src);
          const html = await response.text();
          if (this.hasAttribute('sanitize')) {
            await this.#setHTML(activeContent, html);
          } else {
            activeContent.innerHTML = html;
          }
          activeContent.dataset.loaded = true;
        } catch (error) {
          console.error('Failed to fetch content:', error);
          activeContent.textContent = 'Failed to load content.';
        }
      }
    }
  }

  /**
   * Safely sets the inner HTML of an element, using the Sanitizer API or DOMPurify as a fallback.
   * @param {HTMLElement} elem - The element to update.
   * @param {string} htmlString - The HTML string to set.
   * @private
   */
  async #setHTML(elem, htmlString) {
    let sanitizer;
    if (window.Sanitizer) {
      sanitizer = new window.Sanitizer();
      elem.setHTML(htmlString, { sanitizer });
    } else {
      sanitizer = await ATabset.#loadDOMPurify();
      elem.innerHTML = sanitizer.sanitize(htmlString);
    }
  }

  /**
   * Lazily loads the DOMPurify library.
   * @returns {Promise<DOMPurify>} A promise that resolves to the DOMPurify module.
   * @private
   * @static
   */
  static async #loadDOMPurify() {
    if (!this.#domPurifyPromise) {
      this.#domPurifyPromise = import(this.domPurifyUrl).then(module => module.default);
    }
    return this.#domPurifyPromise;
  }

  /**
   * Gets the active tab index.
   * @returns {number} The 1-based index of the active tab.
   */
  get active() { return this.#active }
  /**
   * Sets the active tab by its 1-based index.
   * @param {number} value - The index of the tab to activate.
   */
  set active(value) { this.setAttribute('active', +value) }

  /**
   * Gets the tab alignment.
   * @returns {string} The current alignment.
   */
  get align() { return this.#align }
  /**
   * Sets the tab alignment.
   * @param {string} value - The alignment ('row', 'row-reverse', 'column', 'column-reverse').
   */
  set align(value) { this.setAttribute('align', value); }

  /**
   * Gets the tab justification.
   * @returns {string} The current justification.
   */
  get justify() { return this.#justify }
  /**
   * Sets the tab justification.
   * @param {string} value - The justification ('stretch', 'center', 'end', etc.).
   */
  set justify(value) { this.setAttribute('justify', value); }

  /**
   * Gets the sanitize state.
   * @returns {boolean} Whether sanitization is enabled.
   */
  get sanitize() { return this.#sanitize }
  /**
   * Sets the sanitize state.
   * @param {boolean} value - True to enable sanitization for fetched content.
   */
  set sanitize(value) { this.setAttribute('sanitize', value); }
}

if (!customElements.get('a-tabset')) customElements.define('a-tabset', ATabset);
