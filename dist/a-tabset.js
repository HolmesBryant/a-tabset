const sheet = new CSSStyleSheet();
          sheet.replaceSync(":host { display: block;}input,input[hidden] { display: none;}#wrapper { display: flex; flex-direction: row; height: 100%;}#tabs { display: flex; flex-direction: column; flex-wrap: nowrap;}#panels { display: grid; flex: 1; min-height: 0; min-width: 0;}#panels > [role=\"tabpanel\"] { contain: layout style; grid-area: 1 / 1; min-height: 0; opacity: 0; overflow: auto; pointer-events: none; visibility: hidden;}#panels > [role=\"tabpanel\"][aria-hidden=\"false\"] { opacity: 1; pointer-events: auto; visibility: visible; z-index: 1;}/***************//**** align ****//***************/:host([align=\"column\"]) #wrapper { flex-direction: row; }:host([align=\"column-reverse\"]) #wrapper { flex-direction: row-reverse; }:host([align=\"column\"]) #tabs,:host([align=\"column-reverse\"]) #tabs { flex-direction: column; flex-wrap: nowrap;}:host([align=\"row\"]) #wrapper { flex-direction: column; }:host([align=\"row-reverse\"]) #wrapper { flex-direction: column-reverse; }:host([align=\"row\"]) #tabs,:host([align=\"row-reverse\"]) #tabs { flex-direction: row; flex-wrap: wrap;}/*****************//**** Justify ****//*****************/:host([justify=\"start\"]) #tabs { justify-content: start; }:host([justify=\"end\"]) #tabs { justify-content: end; }:host([justify=\"center\"]) #tabs { justify-content: center; }:host([justify=\"stretch\"]) #tabs > label { flex: 1; }:host([justify=\"space-around\"]) #tabs { justify-content: space-around; }:host([justify=\"space-between\"]) #tabs { justify-content: space-between; }:host([justify=\"space-evenly\"]) #tabs { justify-content: space-evenly; }");

/**
 * @file a-tabset.js
 * @author Holmes Bryant <https://github.com/HolmesBryant>
 * @license GPL-3.0
 * @version 4.0
 */


const aupdate = Symbol.for('abind.update');

const VALID_ALIGNS = new Set(['row', 'column', 'row-reverse', 'column-reverse']);
const VALID_JUSTIFIES = new Set([
  'start', 'end', 'center', 'stretch',
  'space-around', 'space-between', 'space-evenly'
]);

/**
 * A custom HTML element that renders an accessible tabset.
 * Uses manual slot assignment with Shadow DOM radio inputs, labels, and sections,
 * supports external height constraints with internal scrolling, and provides full
 * keyboard navigation (Arrow keys, Home, End, Enter, Space) with roving tabindex.
 *
 * @class ATabset
 * @extends {HTMLElement}
 *
 * @attr {number} active - 1-based index of the currently active tab (default: 1).
 * @attr {"row"|"column"|"row-reverse"|"column-reverse"} align - Controls the layout orientation of the tabs relative to the content (default: "row").
 * @attr {"start"|"center"|"end"|"space-between"|"space-around"|"space-evenly"|"stretch"} justify - Controls the alignment/spacing of the tab buttons within the track (default: "start").
 * @attr {boolean} no-sanitize - Opt-out attribute to disable HTML sanitization for `data-tabsrc` responses.
 * @attr {boolean} allow-cross-origin - Allows `data-tabsrc` to fetch from cross-origin HTTP(S) URLs.
 *
 * @slot label - Slot for tab buttons (headers).
 * @slot content - Slot for tab panels (bodies). Supports `data-tabsrc` for lazy-loading HTML over HTTP(S).
 */
class ATabset extends HTMLElement {
  /**
   * Optional configuration passed to `new window.Sanitizer(options)` or `DOMPurify.sanitize()`.
   * Leave empty/null to use the sanitizer's secure default configuration.
   * @type {object|null}
   */
  sanitizeOptions = null;

  // --- Attributes ---

  /** @private @type {number} */
  #active = 1;

  /** @private @type {"row"|"column"|"row-reverse"|"column-reverse"} */
  #align = 'row';

  /** @private @type {"start"|"center"|"end"|"space-between"|"space-around"|"space-evenly"|"stretch"} */
  #justify = 'start';

  /** @private @type {boolean} */
  #noSanitize = false;

  /** @private @type {boolean} */
  #allowCrossOrigin = false;

  // --- Private State ---

  /** @private @type {AbortController|null} */
  #abortController = null;

  /** @private @type {MutationObserver|null} */
  #observer = null;

  /** @private @type {boolean} */
  #connected = false;

  /** @private @type {HTMLInputElement[]} */
  #inputs = [];

  /** @private @type {HTMLLabelElement[]} */
  #labels = [];

  /** @private @type {HTMLElement[]} */
  #labelElems = [];

  /** @private @type {HTMLElement[]} */
  #panelWrappers = [];

  /** @private @type {HTMLElement[]} */
  #contentElems = [];

  /** @private @type {HTMLElement|null} */
  #tabs = null;

  /** @private @type {HTMLElement|null} */
  #panels = null;

  /** @private @type {HTMLLabelElement|null} */
  #activeTab = null;

  /** @private @type {HTMLElement|null} */
  #activePanel = null;

  /** @private @type {Map<HTMLElement, AbortController>} */
  #fetchControllers = new Map();

  /** @private @type {boolean} */
  #syncScheduled = false;

  // --- Static Dependencies & Helpers ---

  /** @static @type {string[]} */
  static observedAttributes = [
    'active',
    'align',
    'justify',
    'no-sanitize',
    'allow-cross-origin'
  ];

  /** @static @type {HTMLTemplateElement} */
  static template = document.createElement('template');

  /** @static @type {HTMLInputElement} */
  static #inputProto = document.createElement('input');

  /** @static @type {HTMLLabelElement} */
  static #labelProto = document.createElement('label');

  /** @static @type {HTMLElement} */
  static #sectionProto = document.createElement('section');

  /** @static @type {HTMLSlotElement} */
  static #slotProto = document.createElement('slot');

  static {
    this.template.innerHTML = `
      <div id="wrapper">
        <nav id="tabs" part="tabs" role="tablist"></nav>
        <div id="panels" part="panels"></div>
      </div>
    `;

    this.#inputProto.hidden = true;
    this.#inputProto.type = 'radio';
    this.#inputProto.name = 'tabset';

    this.#labelProto.setAttribute('role', 'tab');
    this.#labelProto.part = 'tab';

    this.#sectionProto.setAttribute('role', 'tabpanel');
    this.#sectionProto.part = 'panel';
  }

  /**
   * Initializes the custom element, attaches an open Shadow Root with
   * manual slot assignment, and adopts the component stylesheet.
   */
  constructor() {
    super();
    this.attachShadow({ mode: 'open', slotAssignment: 'manual' });
    this.shadowRoot.adoptedStyleSheets = [sheet];
    this.shadowRoot.append(ATabset.template.content.cloneNode(true));
  }

  /**
   * Lifecycle callback invoked when an observed attribute is added, changed, or removed.
   * @param {string} attr
   * @param {string|null} oldval
   * @param {string|null} newval
   */
  attributeChangedCallback(attr, oldval, newval) {
    if (oldval === newval) return;

    switch (attr) {
      case 'active':
        newval = Math.max(1, parseInt(newval, 10) || 1);
        this.#active = newval;
        if (this.#connected) this.#updateActive();
        break;
      case 'align':
        newval = VALID_ALIGNS.has(newval) ? newval : 'row';
        this.#align = newval;
        if (this.#connected) this.#updateOrientation();
        break;
      case 'justify':
        newval = VALID_JUSTIFIES.has(newval) ? newval : 'start';
        this.#justify = newval;
        break;
      case 'no-sanitize':
        this.#noSanitize = this.hasAttribute('no-sanitize');
        if (this.#connected) this.#updateActive();
        break;
      case 'allow-cross-origin':
        this.#allowCrossOrigin = this.hasAttribute('allow-cross-origin');
        break;
    }

    globalThis[aupdate]?.(this, attr, newval);
  }

  /**
   * Lifecycle callback invoked when the element is inserted into the document.
   * Observes light DOM children and binds Shadow DOM interaction listeners.
   */
  connectedCallback() {
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    this.#tabs = this.shadowRoot.getElementById('tabs');
    this.#panels = this.shadowRoot.getElementById('panels');

    this.#tabs.addEventListener('keydown', this, { signal });
    this.shadowRoot.addEventListener('change', this, { signal });
    this.align = this.#align;

    this.#observer = new MutationObserver((mutations) => {
      const needsSync = mutations.some((m) =>
        (m.type === 'childList' && m.target === this) ||
        (m.type === 'attributes' && m.target.parentNode === this)
      );
      if (needsSync) this.#scheduleSync();
    });

    this.#observer.observe(this, {
      childList: true,
      attributes: true,
      attributeFilter: ['slot', 'data-tabsrc'],
      subtree: true
    });

    this.#connected = true;
    this.#updateOrientation();
    this.#syncSlots();
  }

  /**
   * Lifecycle callback invoked when the element is removed from the document.
   * Disconnects the observer, aborts listeners/fetches, removes Shadow DOM radio/tab/panel nodes,
   * and clears cached DOM references.
   */
  disconnectedCallback() {
    this.#connected = false;

    if (this.#observer) {
      this.#observer.disconnect();
      this.#observer = null;
    }

    this.#syncScheduled = false;

    if (this.#abortController) {
      this.#abortController.abort();
      this.#abortController = null;
    }

    for (const controller of this.#fetchControllers.values()) {
      controller.abort();
    }
    this.#fetchControllers.clear();

    for (const oldInput of this.#inputs) {
      oldInput.remove();
    }
    this.#tabs?.replaceChildren();
    this.#panels?.replaceChildren();

    this.#activeTab = null;
    this.#activePanel = null;
    this.#inputs = [];
    this.#labels = [];
    this.#labelElems = [];
    this.#panelWrappers = [];
    this.#contentElems = [];
  }

  /**
   * Central event router for Shadow DOM events.
   * @param {Event} event
   */
  handleEvent(event) {
    switch (event.type) {
      case 'keydown':
        this.#onKeyDown(event);
        break;
      case 'change':
        if (event.target instanceof HTMLInputElement && event.target.name === 'tabset') {
          const index = this.#inputs.indexOf(event.target);
          if (index !== -1 && this.#active !== index + 1) {
            this.active = index + 1;
          }
        }
        break;
    }
  }

  // --- Private Methods ---

  /**
   * Lazily fetches external HTML content for a panel from an HTTP(S) `data-tabsrc` URL.
   * Deduplicates concurrent fetches and aborts cleanly if the element disconnects or the panel is removed.
   * @private
   * @param {HTMLElement} panel - The slotted light DOM panel element.
   * @param {string} url - The source URL from `data-tabsrc`.
   * @returns {Promise<void>}
   */
  async #fetchContent(panel, url) {
    if (this.#fetchControllers.has(panel)) return;

    const controller = new AbortController();
    this.#fetchControllers.set(panel, controller);

    try {
      const parsed = new URL(url, window.location.href);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error(`Unsupported protocol: ${parsed.protocol}`);
      }
      if (!this.#allowCrossOrigin && parsed.origin !== window.location.origin) {
        throw new Error(`Cross-origin tabsrc blocked: ${parsed.origin}`);
      }

      const res = await fetch(parsed.href, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get('content-type') || '';
      if (contentType && !/\b(text\/html|text\/plain)\b/i.test(contentType)) {
        throw new Error(`Unsupported Content-Type: ${contentType}`);
      }

      const html = await res.text();
      if (controller.signal.aborted || panel.parentNode !== this) return;

      if (this.#noSanitize === false) {
        this.#sanitizeHtml(panel, html, this.sanitizeOptions);
      } else {
        panel.innerHTML = html;
      }

      panel.dataset.loadedSrc = url;
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error('Tab load failed', err);
      panel.textContent = 'Error loading content.';
      panel.dataset.loadedSrc = url;
    } finally {
      this.#fetchControllers.delete(panel);
    }
  }

  /**
   * Handles accessible keyboard navigation aligned to the visual tablist orientation.
   * @private
   * @param {KeyboardEvent} event
   */
  #onKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const numTabs = this.#labels.length;
    if (numTabs === 0) return;

    const activeIndex = Math.min(Math.max(0, this.#active - 1), numTabs - 1);
    let newIndex = activeIndex;

    // align="row" / "row-reverse" renders #tabs as flex-direction: column (vertical)
    const isVertical = this.#align === 'column' || this.#align === 'column-reverse';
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
    } else if (event.key === 'Enter' || event.key === ' ') {
      const targetIndex = event.target instanceof HTMLLabelElement
        ? this.#labels.indexOf(event.target)
        : -1;
      if (targetIndex === -1) return;
      newIndex = targetIndex;
    } else {
      return;
    }

    event.preventDefault();
    this.active = newIndex + 1;
    this.#labels[newIndex]?.focus();
  }

  /**
   * Sanitizes and inserts HTML using native `setHTML()` or `DOMPurify`,
   * falling back safely to `textContent` if neither is available.
   * @private
   * @param {HTMLElement} elem
   * @param {string} html
   * @param {object|null} [options]
   */
  #sanitizeHtml(elem, html, options = null) {
    const hasNativeSanitizer = Boolean(window?.Sanitizer) && typeof elem?.setHTML === 'function';
    const purifier = globalThis?.DOMPurify;
    const hasOptions = Boolean(options && Object.keys(options).length > 0);

    if (hasNativeSanitizer) {
      if (hasOptions) {
        const sanitizer = new window.Sanitizer(options);
        elem.setHTML(html, { sanitizer });
      } else {
        // Uses the strict default allow-list Sanitizer configuration
        elem.setHTML(html);
      }
      return;
    }

    if (purifier && typeof purifier.sanitize === 'function') {
      const fragment = purifier.sanitize(html, {
        ...(options || {}),
        RETURN_DOM_FRAGMENT: true
      });
      elem.replaceChildren(fragment);
      return;
    }

    console.warn('No HTML Sanitizer or DOMPurify available. Inserting content as textContent.');
    elem.textContent = html;
  }

  /**
   * Coalesces multiple mutations into a single microtask update.
   * @private
   */
  #scheduleSync() {
    if (this.#syncScheduled) return;
    this.#syncScheduled = true;

    queueMicrotask(() => {
      this.#syncScheduled = false;
      if (!this.#connected) return;
      this.#syncSlots();
    });
  }

  /**
   * Indexes light DOM children with `slot="label"` and `slot="content"`,
   * updates Shadow DOM `<input>`, `<label><slot></slot></label>`, and
   * `<section><slot></slot></section>` structures when slotted elements change,
   * and assigns nodes manually without removing them from Light DOM.
   * @private
   */
  #syncSlots() {
    const labels = [];
    const contents = [];

    for (const child of this.children) {
      if (child.slot === 'label') labels.push(child);
      else if (child.slot === 'content') contents.push(child);
    }

    // Abort fetches for panels that were removed from light DOM
    const contentSet = new Set(contents);
    for (const [panel, controller] of this.#fetchControllers.entries()) {
      if (!contentSet.has(panel)) {
        controller.abort();
        this.#fetchControllers.delete(panel);
      }
    }

    const sameLabels =
      labels.length === this.#labelElems.length &&
      labels.every((el, i) => el === this.#labelElems[i]);
    const sameContents =
      contents.length === this.#contentElems.length &&
      contents.every((el, i) => el === this.#contentElems[i]);

    if (sameLabels && sameContents) {
      this.#updateActive(false);
      return;
    }

    const focusedIndex = this.shadowRoot.activeElement instanceof HTMLLabelElement
      ? this.#labels.indexOf(this.shadowRoot.activeElement)
      : -1;

    const inputFrag = new DocumentFragment();
    const tabFrag = new DocumentFragment();
    const panelFrag = new DocumentFragment();

    const nextInputs = [];
    const nextLabels = [];
    const nextPanelWrappers = [];
    const slotAssignments = [];

    labels.forEach((labelEl, i) => {
      const idx = i + 1;

      const input = ATabset.#inputProto.cloneNode();
      input.id = input.className = `tab${idx}`;

      const lbl = ATabset.#labelProto.cloneNode();
      lbl.id = `tab-label-${idx}`;
      lbl.className = `label${idx}`;
      lbl.setAttribute('for', input.id);
      if (i < contents.length) {
        lbl.setAttribute('aria-controls', `tab-panel-${idx}`);
      }

      const slot = ATabset.#slotProto.cloneNode();
      lbl.append(slot);
      slotAssignments.push([slot, labelEl]);

      inputFrag.append(input);
      tabFrag.append(lbl);
      nextInputs.push(input);
      nextLabels.push(lbl);
    });

    contents.forEach((contentEl, i) => {
      const idx = i + 1;

      const section = ATabset.#sectionProto.cloneNode();
      section.id = `tab-panel-${idx}`;
      section.className = `panel${idx}`;
      if (i < labels.length) {
        section.setAttribute('aria-labelledby', `tab-label-${idx}`);
      }

      const slot = ATabset.#slotProto.cloneNode();
      section.append(slot);
      slotAssignments.push([slot, contentEl]);

      panelFrag.append(section);
      nextPanelWrappers.push(section);
    });

    for (const oldInput of this.#inputs) {
      oldInput.remove();
    }

    this.shadowRoot.prepend(inputFrag);
    this.#tabs.replaceChildren(tabFrag);
    this.#panels.replaceChildren(panelFrag);

    for (const [slotEl, node] of slotAssignments) {
      slotEl.assign(node);
    }

    this.#inputs = nextInputs;
    this.#labels = nextLabels;
    this.#labelElems = labels;
    this.#panelWrappers = nextPanelWrappers;
    this.#contentElems = contents;

    this.#updateActive(true);

    if (focusedIndex !== -1) {
      const targetFocus = this.#labels[Math.min(focusedIndex, this.#labels.length - 1)];
      targetFocus?.focus();
    }
  }

  /**
   * Syncs checked radio state, ARIA attributes, roving `tabindex`, `part="active"`,
   * and lazy `data-tabsrc` content loading for the active tab and panel.
   * @private
   * @param {boolean} [resetAll=false]
   */
  #updateActive(resetAll = false) {
    const count = this.#inputs.length;
    if (count === 0) {
      this.#activeTab = null;
      this.#activePanel = null;
      for (const panel of this.#panelWrappers) {
        panel.setAttribute('aria-hidden', 'true');
        panel.part.remove('active');
      }
      return;
    }

    const activeIndex = Math.min(Math.max(0, this.#active - 1), count - 1);
    const nextTab = this.#labels[activeIndex] ?? null;
    const nextPanel = this.#panelWrappers[activeIndex] ?? null;

    if (resetAll) {
      for (let i = 0; i < count; i++) {
        const isActive = i === activeIndex;
        this.#inputs[i].checked = isActive;
        this.#labels[i].setAttribute('aria-selected', String(isActive));
        this.#labels[i].part.toggle('active', isActive);
        this.#labels[i].tabIndex = isActive ? 0 : -1;
      }
      for (let i = 0; i < this.#panelWrappers.length; i++) {
        const isActive = i === activeIndex;
        this.#panelWrappers[i].setAttribute('aria-hidden', String(!isActive));
        this.#panelWrappers[i].part.toggle('active', isActive);
      }
    } else {
      if (this.#activeTab && this.#activeTab !== nextTab) {
        this.#activeTab.setAttribute('aria-selected', 'false');
        this.#activeTab.part.remove('active');
        this.#activeTab.tabIndex = -1;
      }
      if (this.#activePanel && this.#activePanel !== nextPanel) {
        this.#activePanel.setAttribute('aria-hidden', 'true');
        this.#activePanel.part.remove('active');
      }

      this.#inputs[activeIndex].checked = true;
      if (nextTab) {
        nextTab.setAttribute('aria-selected', 'true');
        nextTab.part.add('active');
        nextTab.tabIndex = 0;
      }
      if (nextPanel) {
        nextPanel.setAttribute('aria-hidden', 'false');
        nextPanel.part.add('active');
      }
    }

    this.#activeTab = nextTab;
    this.#activePanel = nextPanel;

    const contentEl = this.#contentElems[activeIndex];
    const src = contentEl?.dataset?.tabsrc;
    if (src && contentEl.dataset.loadedSrc !== src) {
      this.#fetchContent(contentEl, src);
    }
  }

  /**
   * Keeps `aria-orientation` in sync with CSS tablist direction.
   * @private
   */
  #updateOrientation() {
    if (!this.#tabs) return;
    const isVertical = this.#align === 'row' || this.#align === 'row-reverse';
    this.#tabs.setAttribute('aria-orientation', isVertical ? 'vertical' : 'horizontal');
  }

  // --- Public Properties ---

  get active() { return this.#active; }
  set active(value) { this.setAttribute('active', String(value)); }

  get align() { return this.#align; }
  set align(value) { this.setAttribute('align', value); }

  get justify() { return this.#justify; }
  set justify(value) { this.setAttribute('justify', value); }

  get noSanitize() { return this.#noSanitize; }
  set noSanitize(value) { this.toggleAttribute('no-sanitize', !!value); }

  get allowCrossOrigin() { return this.#allowCrossOrigin; }
  set allowCrossOrigin(value) { this.toggleAttribute('allow-cross-origin', !!value); }
}

if (!customElements.get('a-tabset')) customElements.define('a-tabset', ATabset);

export { ATabset as default };
