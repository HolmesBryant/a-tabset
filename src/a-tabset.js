/**
 * @element a-tabset
 * @author Holmes Bryant <https://github.com/HolmesBryant>
 * @license GPL-3.0
 * @version 3.0.0
 */

/**
 *  A custom HTML element that renders a tabset.
 *  Implements "Stacked" layout for consistent height.
 *  Supports external height constraints with internal scrolling.
 *  Fully Accessible Keyboard Navigation (Arrows, Home, End).
 *
 * @class ATabset
 * @extends {HTMLElement}
 *
 * @attr {number} active - The index of the currently active tab (1-based).
 * @attr {"row"|"column"|"row-reverse"|"column-reverse"} align - Controls the layout orientation of the tabs relative to the content.
 * @attr {"start"|"center"|"end"|"space-between"|"space-around"|"stretch"} justify - Controls the alignment/spacing of the tab buttons within the track.
 * @attr {boolean} sanitize - Whether to sanitize HTML content fetched via lazy loading (default: false).
 * @attr {string} dompurify - Custom URL to load DOMPurify from (default: jsdelivr CDN).
 *
 * @slot title - Slot for tab buttons (headers).
 * @slot content - Slot for tab panels (bodies).
 */
export default class ATabset extends HTMLElement {
  // --- Attributes ---

  /**
   * Internal state for the active tab index.
   * @private
   * @type {number}
   */
  #active = 1;

  /**
   * Internal state for layout alignment.
   * @private
   * @type {string}
   */
  #align = "row";

  /**
   * Internal state for tab justification.
   * @private
   * @type {string}
   */
  #justify = "start";

  /**
   * Internal state for HTML sanitization flag.
   * @private
   * @type {boolean}
   */
  #sanitize = false;


  // --- Private ---

  /**
   * Controller to manage event listener cleanup.
   * @private
   * @type {AbortController}
   */
  #abortController;

  /**
   * Cache of slotted title elements.
   * @private
   * @type {HTMLElement[]}
   */
  #titleEls = [];

  /**
   * Cache of slotted content elements.
   * @private
   * @type {HTMLElement[]}
   */
  #contentEls = [];


  // Dependencies

  /**
   * Promise that resolves when DOMPurify is loaded.
   * @private
   * @static
   * @type {Promise<any>}
   */
  static #domPurifyPromise;

  /**
   * The URL used to fetch DOMPurify for sanitization.
   * @private
   * @static
   * @type {string}
   */
  static #domPurifyUrl = "https://cdn.jsdelivr.net/npm/dompurify@3.1.5/dist/purify.es.mjs";

  // Public Static

  /**
   * attributes to observe for the `attributeChangedCallback`.
   * @returns {string[]}
   */
  static observedAttributes = [
    'active',
    'align',
    'justify',
    'sanitize',
    'dompurify'
  ];

  /**
   * The Shadow DOM template.
   * @type {HTMLTemplateElement}
   */
  static template = document.createElement('template');

  /**
   * Static initialization block to populate the template.
   */
  static {
    this.template.innerHTML = `
    <style>
      :host {
        --atabset-bg1-color: hsl(40, 23%, 95%);
        --atabset-bg2-color: hsl(40, 17%, 90%);
        --atabset-bg3-color: hsl(38, 15%, 86%);
        --atabset-border-color: hsl(38, 15%, 86%);
        --atabset-accent-color: dodgerblue;
        --atabset-accent-text: white;
        --atabset-text-color: hsl(36, 9%, 20%);
        --atabset-tab-padding: .5rem 1rem;
        --atabset-content-padding: 1rem;
        --atabset-tab-radius: 5px 5px 0 0;
        --atabset-content-radius: 0 0 10px 10px;
        --atabset-transition: all .25s;

        display: block;
        height: 100%;
        overflow: hidden;
        color: var(--atabset-text-color);
        font-family: system-ui, sans-serif;
        box-sizing: border-box;
      }

      *, *::before, *::after {
        box-sizing: border-box;
      }

      #wrapper {
        display: flex;
        flex-direction: column;
        height: 100%;
        width: 100%;
      }

      #tab-track {
        display: flex;
        flex-shrink: 0;
        flex-wrap: nowrap;
        background: var(--atabset-bg1-color);
        list-style: none;
        margin: 0;
        padding: 0;
        overflow-x: auto;
        user-select: none;
        scrollbar-width: none;
        border-bottom: 1px solid var(--atabset-border-color);
        z-index: 10;

        /* Default Alignment */
        justify-content: flex-start;
      }

      #tab-track::-webkit-scrollbar { display: none; }

      /* -- Slotted Titles (Tab Buttons) -- */
      ::slotted([slot="title"]) {
        align-items: center;
        background: var(--atabset-bg2-color);
        border: 1px solid var(--atabset-border-color);
        border-bottom: none;
        border-radius: var(--atabset-tab-radius);
        cursor: pointer;
        display: inline-flex;
        font-weight: normal;
        justify-content: center;
        margin-right: -1px;
        opacity: 0.7;
        outline: none;
        padding: var(--atabset-tab-padding);
        position: relative;
        top: 1px;
        transition: var(----atabset-transition);
        white-space: nowrap;
      }

      ::slotted([slot="title"]:focus-visible) {
        outline: 2px solid var(--atabset-accent-color);
        outline-offset: -2px;
        z-index: 5;
      }

      ::slotted([slot="title"]:active),
      ::slotted([slot="title"]:hover) {
        opacity: 1;
        background: var(--atabset-accent-color);
        color: var(--atabset-accent-text);
        z-index: 1;
      }

      ::slotted([slot="title"][aria-selected="true"]) {
        opacity: 1;
        background: var(--atabset-bg3-color);
        font-weight: bold;
        border-top: 2px solid var(--atabset-accent-color);
        z-index: 2;
      }

      /* -- Content Track (Body) -- */
      #content-track {
        background: var(--atabset-bg3-color);
        border: 1px solid var(--atabset-border-color);
        border-top: none;
        border-radius: var(--atabset-content-radius);
        display: grid;
        flex: 1;
        grid-template-areas: "stack";
        overflow-x: hidden;
        overflow-y: auto;
        position: relative;
      }

      /* -- Slotted Panels -- */
      ::slotted([slot="content"]) {
        grid-area: stack;
        visibility: hidden;
        opacity: 0;
        pointer-events: none;
        padding: var(--atabset-content-padding);
        width: 100%;
        transition: var(--atabset-transition);
      }

      ::slotted([slot="content"][aria-hidden="false"]) {
        visibility: visible;
        opacity: 1;
        pointer-events: auto;
        z-index: 1;
      }

      /* --- ALIGNMENT MODIFIERS --- */

      :host([align="column"]) #wrapper { flex-direction: row; }

      :host([align="column"]) #tab-track {
        flex-direction: column;
        width: auto;
        min-width: 150px;
        border-bottom: none;
        border-right: 1px solid var(--atabset-border-color);
      }

      :host([align="column"]) ::slotted([slot="title"]) {
        border-bottom: 1px solid var(--atabset-border-color);
        border-right: none;
        margin-right: 0;
        margin-bottom: -1px;
        left: 1px;
        top: 0;
      }

      :host([align="column"]) ::slotted([slot="title"][aria-selected="true"]) {
        border-top: 1px solid var(--atabset-border-color);
        border-left: 2px solid var(--atabset-accent-color);
      }

      :host([align="row-reverse"]) #wrapper { flex-direction: column-reverse; }
      :host([align="row-reverse"]) #tab-track { border-bottom: none; border-top: 1px solid var(--atabset-border-color); }
      :host([align="row-reverse"]) ::slotted([slot="title"]) { border-bottom: 1px solid var(--atabset-border-color); border-top: none; top: -1px; }
      :host([align="row-reverse"]) ::slotted([slot="title"][aria-selected="true"]) { border-bottom: 2px solid var(--atabset-accent-color); }

      :host([align="column-reverse"]) #wrapper { flex-direction: row-reverse; }
      :host([align="column-reverse"]) #tab-track { flex-direction: column; min-width: 150px; border-bottom: none; border-left: 1px solid var(--atabset-border-color); }
      :host([align="column-reverse"]) ::slotted([slot="title"]) { border-bottom: 1px solid var(--atabset-border-color); border-left: none; margin-bottom: -1px; right: 1px; top: 0; }
      :host([align="column-reverse"]) ::slotted([slot="title"][aria-selected="true"]) { border-top: 1px solid var(--atabset-border-color); border-right: 2px solid var(--atabset-accent-color); }

      /* --- JUSTIFY MODIFIERS --- */

      :host([justify="stretch"]) ::slotted([slot="title"]) { flex: 1; }
      :host([justify="center"]) #tab-track { justify-content: center; }
      :host([justify="end"]) #tab-track { justify-content: flex-end; }
      :host([justify="space-between"]) #tab-track { justify-content: space-between; }
      :host([justify="space-around"]) #tab-track { justify-content: space-around; }
    </style>

    <div id="wrapper">
      <div id="tab-track" role="tablist">
        <slot name="title"></slot>
      </div>
      <div id="content-track">
        <slot name="content"></slot>
      </div>
    </div>
    `;
  }

  /**
   * Initializes the web component and attaches the shadow DOM.
   */
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  /**
   * Called when one of the observed attributes changes.
   * @param {string} attr - The name of the attribute that changed.
   * @param {string|null} oldval - The previous value of the attribute.
   * @param {string|null} newval - The new value of the attribute.
   */
  attributeChangedCallback(attr, oldval, newval) {
    if (oldval === newval) return;
    switch (attr) {
      case 'active':
        newval = parseInt(newval) || 1;
        this.#active = newval;
        this.#updateActive();
        break;
      case 'align':
        this.#align = newval;
        break;
      case 'justify':
        this.#justify = newval;
        break;
      case 'sanitize':
        newval = newval !== 'false';
        this.#sanitize = newval;
        break;
      case 'dompurify':
        if (newval && newval !== ATabset.#domPurifyUrl) {
          ATabset.#domPurifyUrl = newval;
          // Clear the cache so the next fetch uses the new URL
          ATabset.#domPurifyPromise = null;
        }
        break;
    }

    window.abind?.update?.(this, attr, newval);
  }

  /**
   * Called when the element is inserted into the DOM.
   * Sets up event listeners for slots, clicks, and keyboard navigation.
   */
  connectedCallback() {
    if (!this.shadowRoot.querySelector('#wrapper')) {
      this.shadowRoot.append(ATabset.template.content.cloneNode(true));
    }

    if (!this.#abortController) this.#abortController = new AbortController();
    const {signal} = this.#abortController;

    const titleSlot = this.shadowRoot.querySelector('slot[name="title"]');
    const contentSlot = this.shadowRoot.querySelector('slot[name="content"]');
    const tabTrack = this.shadowRoot.getElementById('tab-track');

    titleSlot.addEventListener('slotchange', () => this.#onSlotChange(titleSlot, contentSlot), {signal: signal});
    contentSlot.addEventListener('slotchange', () => this.#onSlotChange(titleSlot, contentSlot), {signal: signal});

    tabTrack.addEventListener('click', (event) => {
      const clickedTab = event.composedPath().find(el =>
        el.nodeType === 1 && el.getAttribute('slot') === 'title'
      );
      if (clickedTab) {
        const index = this.#titleEls.indexOf(clickedTab);
        if (index > -1) this.active = index + 1;
      }
    }, {signal:signal});

    tabTrack.addEventListener('keydown', this.#onKeyDown.bind(this), {signal:signal});
    this.#onSlotChange(titleSlot, contentSlot);
  }

  /**
   * Called when the element is removed from the DOM.
   * Cleans up event listeners and references.
   */
  disconnectedCallback() {
    if (this.#abortController) {
      this.#abortController.abort();
      this.#abortController = null;
    }

    this.#titleEls = [];
    this.#contentEls = [];
  }

  // -- Private Methods --

  /**
   * Handles `slotchange` events to index tabs and panels.
   * Assigns ARIA roles and IDs to slotted elements.
   * @private
   * @param {HTMLSlotElement} titleSlot
   * @param {HTMLSlotElement} contentSlot
   */
  #onSlotChange(titleSlot, contentSlot) {
    this.#titleEls = titleSlot.assignedElements();
    this.#contentEls = contentSlot.assignedElements();

    this.#titleEls.forEach((el, index) => {
      el.setAttribute('role', 'tab');
      if (!el.id) el.id = `atab-${Math.random().toString(36).slice(2, 9)}`;
    });

    this.#contentEls.forEach((el, index) => {
      el.setAttribute('role', 'tabpanel');
      const associatedTab = this.#titleEls[index];
      if (associatedTab) {
        el.setAttribute('aria-labelledby', associatedTab.id);
      }
    });

    this.#updateActive();
  }

  /**
   * Handles keyboard navigation (Arrows, Home, End) for accessibility.
   * Moves focus and updates the active tab.
   * @private
   * @param {KeyboardEvent} event
   */
  #onKeyDown(event) {
    if (this.#titleEls.length === 0) return;

    const activeIndex = this.active - 1;
    let newIndex = activeIndex;
    const numTabs = this.#titleEls.length;

    // Determine orientation
    const isVertical = this.align === 'column' || this.align === 'column-reverse';
    const isHorizontal = !isVertical;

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

    event.preventDefault(); // Prevent scroll
    this.active = newIndex + 1; // Update State

    // Move Focus to the new tab
    if (this.#titleEls[newIndex]) {
      this.#titleEls[newIndex].focus();
    }
  }

  /**
   * Updates the DOM to reflect the currently active tab.
   * Toggles ARIA attributes and triggers lazy loading if applicable.
   * @private
   * @returns {Promise<void>}
   */
  async #updateActive() {
    const activeIndex = this.#active - 1;

    // Reset All
    this.#titleEls.forEach(el => {
      el.setAttribute('aria-selected', 'false');
      el.setAttribute('tabindex', '-1');
    });
    this.#contentEls.forEach(el => el.setAttribute('aria-hidden', 'true'));

    // Set Active
    const activeTab = this.#titleEls[activeIndex];
    const activePanel = this.#contentEls[activeIndex];

    if (activeTab && activePanel) {
      activeTab.setAttribute('aria-selected', 'true');
      activeTab.setAttribute('tabindex', '0');
      activePanel.setAttribute('aria-hidden', 'false');

      // Fetch lazy content if needed
      const src = activePanel.getAttribute('src');
      if (src && !activePanel.dataset.loaded) {
        this.#fetchContent(activePanel, src);
      }
    }
  }

  /**
   * Fetches external HTML content for a panel if a `src` attribute is present.
   * @private
   * @param {HTMLElement} panel - The tab panel element.
   * @param {string} src - The URL to fetch content from.
   * @returns {Promise<void>}
   */
  async #fetchContent(panel, src) {
   try {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    panel.innerHTML = this.sanitize ? await this.#sanitizeHtml(html) : html;
    panel.dataset.loaded = "true";
   } catch (e) {
      console.error("Tab load failed", e);
      panel.textContent = "Error loading content.";
   }
  }

  /**
   * Lazily imports DOMPurify and sanitizes the provided HTML string.
   * @private
   * @param {string} html - The raw HTML string.
   * @returns {Promise<string>} The sanitized HTML.
   */
  async #sanitizeHtml(html) {
    // Check if we already have the promise for the current global URL
    if (!ATabset.#domPurifyPromise) {

      // If not, fetch it using the static global URL
      ATabset.#domPurifyPromise = import(ATabset.#domPurifyUrl)
        .then(m => m.default)
        .catch(err => {
          console.error("Failed to load DOMPurify:", err);
          // If it fails, clear the promise so we can try again later
          ATabset.#domPurifyPromise = null;
          throw err;
        });
    }

    // Await the shared promise
    const purify = await ATabset.#domPurifyPromise;
    return purify.sanitize(html);
  }

  // --- Public Properties ---

  /**
   * Gets or sets the active tab index (1-based).
   * @type {number}
   */
  get active() { return this.#active; }
  set active(value) { this.setAttribute('active', value) }

  /**
   * Gets or sets the layout alignment (row/column/etc).
   * @type {string}
   */
  get align() { return this.#align; }
  set align(value) { this.setAttribute('align', value) }

  /**
   * Gets or sets the justification of the tab buttons.
   * @type {string}
   */
  get justify() { return this.#justify; }
  set justify(value) { this.setAttribute('justify', value) }

  /**
   * Gets or sets whether to sanitize lazy-loaded content.
   * @type {boolean}
   */
  get sanitize() { return this.#sanitize; }
  set sanitize(value) { this.setAttribute('sanitize', value) }

  /**
   * Gets or sets the URL for the DOMPurify library.
   * @type {string}
   */
  get dompurify() { return ATabset.#domPurifyUrl }
  set dompurify(value) { this.setAttribute('dompurify', value) }
}

if (!customElements.get('a-tabset')) customElements.define('a-tabset', ATabset);
