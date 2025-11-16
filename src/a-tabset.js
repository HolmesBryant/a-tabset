/**
 * A custom element that creates a tabbed interface.
 * @class ATabset
 * @extends HTMLElement
 * @author Holmes Bryant <https://github.com/HolmesBryant>
 * @license GPL-3.0
 */
export default class ATabset extends HTMLElement {
  // ---- Attributes

  /**
   * The index of the currently active tab (1-based).
   * @type {number}
   * @private
   * @default 1
   */
  #active = 1;

  /**
   * The orientation of the tabset. Acceptable values are "row", "row-reverse", "column", "column-reverse".
   * @type {String}
   * @private
   */
  #align = "row";

  /**
   * The justification of the tabs. Acceptable values are "start", "end", "center", "stretch", "space-around", "space-between"
   * @type {String}
   * @private
   */
  #justify = "stretch";

  // ---- Private

  #abortController;

  /**
   * Caching mechanism for fetched content to prevent redundant network requests.
   * @type {Map<string, string>}
   * @private
   */
  #cache = new Map();

  #contents;

  #main;

  #tabs;

  static #domPurifyPromise;

  // ---- Public

  static domPurifyUrl = "https://cdn.jsdelivr.net/npm/dompurify@3.1.5/dist/purify.es.mjs";

  /**
   * The observed attributes for this element.
   * @static
   * @type {string[]}
   */
  static observedAttributes = [
    'active',
    'align',
    'justify'
  ];

  /**
   * The template for the tabset's shadow DOM.
   * @static
   * @type {HTMLTemplateElement}
   */
  static template = document.createElement('template');

  static {
    this.template.innerHTML = `
      <style>
        :host {
          --bg-active: white;
          --bg-inactive: lightgray;
          --border-color: silver;
          --justify: start;
          --pad: .5rem;
          --transition-duration: .25s;
          --height: 100%;
          display: flex;
          min-height: var(--height);
        }

        @media (prefers-color-scheme: dark) {
          :host {
            --bg-active: hsl(0, 0%, 40%);
            --bg-inactive: hsl(0, 0%, 20%);
          }
        }

        section {
          display: flex;
          flex-direction: column;
          height: inherit;
          overflow: hidden;
        }

        section.tabset-column { flex-direction: row; }
        section.tabset-column-reverse { flex-direction: row-reverse; }

        section.tabset-column #tabs,
        section.tabset-column-reverse #tabs { flex-direction: column; }

        section.tabset-row-reverse #tabs { flex-direction: row-reverse; }

        .flex1 { flex: 1; }

        #tabs {
          display: flex;
          flex-direction: row;
          flex-wrap: nowrap;
          justify-content: var(--justify);
          position: relative;
          z-index: 1;
        }

        .tabset-column #tabs { left: 1px; }
        .tabset-column-reverse #tabs { left: -1px; }

        #content {
          background: var(--bg-active);
          border: 1px solid var(--border-color);
          box-sizing: border-box;
          flex: 1;
          height: inherit;
          position: relative;
          z-index: 0;
        }

        ::slotted(.tabset-flex0) { flex-basis: max-content; }
        ::slotted(.tabset-flex1) { flex: 1; }

        ::slotted(.tabset-tab) {
          background: var(--bg-inactive);
          border-style: solid;
          border-width: 1px;
          border-color: var(--border-color);
          box-sizing: content-box;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: var(--pad);
          position: relative;
          transition: background var(--transition-duration);
          z-index: 1;
        }

        ::slotted(.tabset-tab:focus-visible) {
          outline: 2px solid blue;
          outline-offset: -2px;
        }

        ::slotted(.tabset-tab.tabset-row.active) { border-bottom-width: 0; }
        ::slotted(.tabset-tab.tabset-column),
        ::slotted(.tabset-tab.tabset-column-reverse) { width: 100%; }
        ::slotted(.tabset-tab.active) { background: var(--bg-active); }
        ::slotted(.tabset-tab.tabset-row.active) { margin-bottom: -1px; }
        ::slotted(.tabset-tab.tabset-column.active) { border-right-width: 0; }
        ::slotted(.tabset-tab.tabset-column-reverse.active) { border-left-width: 0; }

        ::slotted(.tabset-content) {
          box-sizing: border-box;
          display: none;
          height: 100%;
          padding: var(--pad);
          width: 100%;
        }

        ::slotted(.tabset-content.active) {
          display: block;
        }
      </style>

      <section part="wrapper">
        <div id="tabs" role="tablist" part="tabs">
          <slot name="title"></slot>
        </div>
        <div id="content" part="content">
          <slot name="content"></slot>
        </div>
      </section>
    `;
  }

  /**
   * @constructor
   */
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  // ---- LIFECYCLE

  /**
   * Called when an observed attribute changes.
   * @param {string} attr The name of the attribute.
   * @param {string} oldval The old value of the attribute.
   * @param {string} newval The new value of the attribute.
   */
  attributeChangedCallback(attr, oldval, newval) {
    if (oldval === newval) return;
    switch (attr) {
      case 'active': {
        const newIndex = parseInt(newval, 10);
        // IMPROVEMENT: Gracefully handle non-numeric inputs for the 'active' attribute.
        if (isNaN(newIndex)) {
          console.warn(`ATabset: Invalid 'active' attribute value "${newval}". It must be a number.`, this);
          this.#active = 1; // Default to the first tab
        } else {
          this.#active = newIndex;
        }
        this.#selectTab(this.#active);
        break;
      }
      case 'align':
        this.#align = newval;
        this.#setAlign(newval);
        break;
      case 'justify':
        this.#justify = newval;
        this.#setJustify(newval);
        break;
    }
  }

  /**
   * Called when the element is connected to the DOM.
   */
  connectedCallback() {
    this.shadowRoot.appendChild(ATabset.template.content.cloneNode(true));
    const titleSlot = this.shadowRoot.querySelector('slot[name="title"]');
    const contentSlot = this.shadowRoot.querySelector('slot[name="content"]');
    const tabsContainer = this.shadowRoot.querySelector('#tabs');

    this.#abortController = new AbortController();
    this.#main = this.shadowRoot.querySelector('section');
    this.#tabs = titleSlot.assignedElements({ flatten: true }).filter(el => el.parentElement === this);
    this.#contents = contentSlot.assignedElements({ flatten: true }).filter(el => el.parentElement === this);

    this.#setAlign(this.align);
    this.#setJustify(this.justify);
    this.#renderTabs();
    this.#selectTab(this.active);

    tabsContainer.addEventListener('click', this.#handleClick.bind(this), { signal: this.#abortController.signal });
    tabsContainer.addEventListener('focus', this.#handleFocus.bind(this), { signal: this.#abortController.signal, bubbles: true });
    tabsContainer.addEventListener('keydown', this.#handleKeyDown.bind(this), { signal: this.#abortController.signal });
  }

  /**
   * Called when the element is disconnected from the DOM.
   */
  disconnectedCallback() {
    if (this.#abortController) {
      this.#abortController.abort();
      this.#abortController = null;
    }
    this.#contents = null;
    this.#tabs = null;
    this.#main = null;
  }

  // ---- PRIVATE

  /**
   * Fetches content from a URL, caches it, and safely inserts it into the DOM.
   * @param {HTMLElement} elem The element to populate.
   * @param {string} src The URL to fetch content from.
   */
  async fetchData(elem, src) {
    let content;
    if (this.#cache.has(src)) {
      this.#setHTML(elem, this.#cache.get(src));
      return;
    }

    try {
      const response = await fetch(src, { signal: this.#abortController?.signal });
      if (!response.ok) {
        content = `Fetch Error! Status: ${response.status}`;
        console.error(content);
        return elem.innerHTML = `<p>${content}</p>`;
      }
      content = await response.text();
      this.#cache.set(src, content);
      this.#setHTML(elem, content);
    } catch (error) {
      if (error.name === 'AbortError') return;
      content = `Error fetching content for tab: ${error}`;
      console.error(error, this);
      elem.innerHTML = `<p>${content}</p>`;
    }
  }

  /**
   * Sets the HTML content of an element, sanitizing it to prevent XSS.
   * @param {HTMLElement} elem The element to update.
   * @param {string} htmlString The HTML string to sanitize and insert.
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
   * Handles click events on the tab container.
   * @param {MouseEvent} event
   */
  #handleClick(event) {
    const clickedTab = event.target.closest('[role="tab"]');
    if (!clickedTab || !this.#tabs.includes(clickedTab)) return;

    const idx = this.#tabs.indexOf(clickedTab) + 1;
    this.active = idx;
  }

  #handleFocus(event) {
    console.log(event);
  }

  /**
   * Handles keyboard navigation for the tabs.
   * @param {KeyboardEvent} event
   */
  #handleKeyDown(event) {
    const activeIndex = this.active - 1;
    let newIndex = activeIndex;

    const isVertical = this.align === 'column' || this.align === 'column-reverse';
    const isHorizontal = !isVertical;

    if (event.key === 'ArrowRight' && isHorizontal) {
      newIndex = (activeIndex + 1) % this.#tabs.length;
    } else if (event.key === 'ArrowLeft' && isHorizontal) {
      newIndex = (activeIndex - 1 + this.#tabs.length) % this.#tabs.length;
    } else if (event.key === 'ArrowDown' && isVertical) {
      newIndex = (activeIndex + 1) % this.#tabs.length;
    } else if (event.key === 'ArrowUp' && isVertical) {
      newIndex = (activeIndex - 1 + this.#tabs.length) % this.#tabs.length;
    } else if (event.key === 'Home') {
      newIndex = 0;
    } else if (event.key === 'End') {
      newIndex = this.#tabs.length - 1;
    } else {
      return; // Exit if it's not a navigation key
    }

    event.preventDefault();
    this.#tabs[newIndex].focus();
    this.active = newIndex + 1;
  }

  static async #loadDOMPurify() {
    if (!this.#domPurifyPromise) {
      this.#domPurifyPromise = import(this.domPurifyUrl).then(module => module.default);
    }

    return this.#domPurifyPromise;
  }

  /**
   * Sets the orientation of the tabset.
   * @param {string} value
   */
  #setAlign(value) {
    if (!this.#main) return;
    const trimmedValue = value?.trim() || 'row';
    const allowed = ['row', 'column', 'row-reverse', 'column-reverse'];
    if (!allowed.includes(trimmedValue)) return;

    this.#main.className = `tabset-${trimmedValue}`;
    for (const tab of this.#tabs) {
      tab.classList.remove(...allowed.map(v => `tabset-${v}`));
      tab.classList.add(`tabset-${trimmedValue}`);
    }
  }

  /**
   * Sets the justification of the tabs.
   * @param {string} value
   */
  #setJustify(value) {
    if (!this.#main) return;
    const trimmedValue = value?.trim() || 'start';
    const allowed = ['stretch', 'start', 'end', 'center', 'space-around', 'space-between'];
    if (!allowed.includes(trimmedValue)) {
      console.error(`Error: justify attribute accepts one of ${allowed}. Value given was: ${trimmedValue}`, this);
      return;
    }

    const isStretch = trimmedValue === 'stretch';
    if (!isStretch) {
      this.style.setProperty('--justify', trimmedValue);
    } else {
      this.style.removeProperty('--justify');
    }

    for (const tab of this.#tabs) {
      tab.classList.toggle('tabset-flex1', isStretch);
      tab.classList.toggle('tabset-flex0', !isStretch);
    }
  }

  /**
   * Renders the tabs.
   */
  #renderTabs() {
    if (!this.#tabs) return;
    this.#tabs.forEach((tab, index) => {
      const content = this.#contents[index];
      const tabId = `tab-${index + 1}`;
      const panelId = `panel-${index + 1}`;

      tab.id = tabId;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panelId);
      tab.classList.add('tabset-tab');

      if (content) {
        content.id = panelId;
        content.setAttribute('role', 'tabpanel');
        content.setAttribute('aria-labelledby', tabId);
        content.classList.add('tabset-content');
      }
    });
  }

  /**
   * Selects a tab by its index.
   * @param {number} index The index of the tab to select (1-based).
   */
  #selectTab(index) {
    if (!this.#tabs || this.#tabs.length === 0) return;

    let validIndex = index;
    if (index < 1 || index > this.#tabs.length) {
      console.warn(`ATabset: 'active' index ${index} is out of bounds. Defaulting to 1.`, this);
      validIndex = 1;
    }

    const realIndex = validIndex - 1;

    this.#tabs.forEach((tab, i) => {
      const content = this.#contents[i];
      const isActive = (i === realIndex);

      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', isActive);
      tab.setAttribute('tabindex', isActive ? '0' : '-1');

      if (content) {
        content.classList.toggle('active', isActive);
      }

      if (isActive) {
        const datasrc = content?.dataset.src;
        if (datasrc) {
          this.fetchData(content, datasrc);
        }
      }
    });

    if (validIndex !== this.active) this.active = validIndex;
  }

  // ------ GETTERS / SETTERS

  get active() { return this.#active; }
  set active(value) { this.setAttribute('active', value); }

  get align() { return this.#align; }
  set align(value) { this.setAttribute('align', value); }

  get justify() { return this.#justify; }
  set justify(value) { this.setAttribute('justify', value); }
}

if (!customElements.get('a-tabset')) {
  customElements.define('a-tabset', ATabset);
}
