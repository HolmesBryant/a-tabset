/**
 * Test suite for ATabset
 * @file a-tabset.test.js
 */

import ATabset from '../src/a-tabset.js';
import ATestRunner from './ATestRunner.min.js';

const runner = new ATestRunner(import.meta.url);
runner.output = "#results";

const {
  equal,
  group,
  info,
  spyOn,
  test,
  wait
} = runner;

/**
 * Helper to create and mount an <a-tabset> with N tabs.
 */
function createTabset(count = 3, attrs = {}) {
  const el = document.createElement('a-tabset');

  for (const [key, val] of Object.entries(attrs)) {
    if (val === true) el.setAttribute(key, '');
    else if (val !== false && val != null) el.setAttribute(key, String(val));
  }

  const labels = [];
  const contents = [];

  for (let i = 1; i <= count; i++) {
    const lbl = document.createElement('span');
    lbl.slot = 'label';
    lbl.textContent = `Tab ${i}`;

    const content = document.createElement('div');
    content.slot = 'content';
    content.textContent = `Panel ${i}`;

    labels.push(lbl);
    contents.push(content);
    el.append(lbl, content);
  }

  document.body.append(el);
  return { el, labels, contents };
}

group('Custom Element Registration & Initial State', () => {
  const el = document.createElement('a-tabset');

  test('is registered in customElements as "a-tabset"', () => {
    return customElements.get('a-tabset') === ATabset;
  }, true);

  test('attaches an open ShadowRoot with manual slotAssignment', () => {
    return el.shadowRoot?.mode === 'open' && el.shadowRoot?.slotAssignment === 'manual';
  }, true);

  test('adopts the shadow stylesheet', () => {
    return el.shadowRoot.adoptedStyleSheets.length > 0 &&
      el.shadowRoot.adoptedStyleSheets[0] instanceof CSSStyleSheet;
  }, true);

  test('renders initial shadow DOM structure', () => {
    const wrapper = el.shadowRoot.getElementById('wrapper');
    const tabs = el.shadowRoot.getElementById('tabs');
    const panels = el.shadowRoot.getElementById('panels');
    return Boolean(wrapper) &&
      tabs?.getAttribute('role') === 'tablist' &&
      tabs?.getAttribute('part') === 'tabs' &&
      panels?.getAttribute('part') === 'panels';
  }, true);

  test('has expected default property values', () => {
    const obj = {
      active: el.active,
      align: el.align,
      justify: el.justify,
      noSanitize: el.noSanitize,
      allowCrossOrigin: el.allowCrossOrigin,
      sanitizeOptions: el.sanitizeOptions
    };

    // return JSON.stringify(obj, null, 2)
    return equal(
      obj,
      {
        active: 1,
        align: 'column',
        justify: 'start',
        noSanitize: false,
        allowCrossOrigin: false,
        sanitizeOptions: null
      }
    );
  }, true);
});

group('Attributes & Properties Reflection / Validation', () => {
  const { el } = createTabset(3);

  test('active property reflects to attribute and vice versa', () => {
    el.active = 2;
    const attrVal = el.getAttribute('active');
    el.setAttribute('active', '3');
    return attrVal === '2' && el.active === 3;
  }, true);

  test('active clamps non-positive and invalid values to 1', () => {
    el.setAttribute('active', '0');
    const zero = el.active;
    el.setAttribute('active', '-5');
    const neg = el.active;
    el.setAttribute('active', 'not-a-number');
    const nan = el.active;
    return zero === 1 && neg === 1 && nan === 1;
  }, true);

  test('align accepts valid values and falls back to "row" for invalid values', () => {
    const valid = ['row', 'column', 'row-reverse', 'column-reverse'];
    const allValid = valid.every((val) => {
      el.align = val;
      return el.align === val && el.getAttribute('align') === val;
    });
    el.setAttribute('align', 'diagonal');
    return allValid && el.align === 'row';
  }, true);

  test('align syncs aria-orientation on #tabs', () => {
    const tabs = el.shadowRoot.getElementById('tabs');
    el.align = 'row';
    const rowOri = tabs.getAttribute('aria-orientation');
    el.align = 'row-reverse';
    const rowRevOri = tabs.getAttribute('aria-orientation');
    el.align = 'column';
    const colOri = tabs.getAttribute('aria-orientation');
    el.align = 'column-reverse';
    const colRevOri = tabs.getAttribute('aria-orientation');
    return equal([rowOri, rowRevOri, colOri, colRevOri], ['vertical', 'vertical', 'horizontal', 'horizontal']);
  }, true);

  test('justify accepts valid values and falls back to "start" for invalid values', () => {
    const valid = ['start', 'end', 'center', 'stretch', 'space-around', 'space-between', 'space-evenly'];
    const allValid = valid.every((val) => {
      el.justify = val;
      return el.justify === val && el.getAttribute('justify') === val;
    });
    el.setAttribute('justify', 'invalid-justify');
    return allValid && el.justify === 'start';
  }, true);

  test('noSanitize property syncs with no-sanitize attribute', () => {
    el.noSanitize = true;
    const hasAttr = el.hasAttribute('no-sanitize');
    const propTrue = el.noSanitize;

    el.noSanitize = false;
    const addedAttr = el.hasAttribute('no-sanitize');
    const obj = { hasAttr, propTrue, addedAttr, noSanitize:el.noSanitize };
    const result = hasAttr === true && propTrue === true && addedAttr === false && el.noSanitize === false;
    return result;
  }, true);

  test('allowCrossOrigin property syncs with allow-cross-origin attribute', () => {
    el.allowCrossOrigin = true;
    const hasAttr = el.hasAttribute('allow-cross-origin');
    el.allowCrossOrigin = false;
    return hasAttr && !el.hasAttribute('allow-cross-origin') && el.allowCrossOrigin === false;
  }, true);

  test('invokes global abind.update symbol on attribute changes', () => {
    const sym = Symbol.for('abind.update');
    const prev = globalThis[sym];
    const calls = [];
    globalThis[sym] = (...args) => calls.push(args);

    try {
      el.setAttribute('align', 'column');
      return calls.length === 1 && calls[0][0] === el && calls[0][1] === 'align' && calls[0][2] === 'column';
    } finally {
      if (prev === undefined) delete globalThis[sym];
      else globalThis[sym] = prev;
    }
  }, true);

  el.remove();
});

group('Manual Slot Assignment & ARIA Semantics', () => {
  const { el, labels, contents } = createTabset(3);
  const ignored = document.createElement('div');
  ignored.textContent = 'Ignored';
  el.append(ignored);

  test('creates matching hidden radio inputs, tab labels, and tabpanels', () => {
    const inputs = el.shadowRoot.querySelectorAll('input[type="radio"][name="tabset"]');
    const tabLabels = el.shadowRoot.querySelectorAll('#tabs > label[role="tab"]');
    const panels = el.shadowRoot.querySelectorAll('#panels > section[role="tabpanel"]');
    return inputs.length === 3 &&
      tabLabels.length === 3 &&
      panels.length === 3 &&
      [...inputs].every((i) => i.hidden === true);
  }, true);

  test('manually assigns Light DOM nodes to Shadow DOM slots without moving them', () => {
    const tabSlots = el.shadowRoot.querySelectorAll('#tabs > label > slot');
    const panelSlots = el.shadowRoot.querySelectorAll('#panels > section > slot');

    const labelsMatch = [...tabSlots].every((slot, i) => slot.assignedElements()[0] === labels[i]);
    const contentsMatch = [...panelSlots].every((slot, i) => slot.assignedElements()[0] === contents[i]);
    const stillInLightDom = labels.every((l) => l.parentNode === el) && contents.every((c) => c.parentNode === el);

    return labelsMatch && contentsMatch && stillInLightDom;
  }, true);

  test('wires for, aria-controls, aria-labelledby, ids, and parts properly', () => {
    const lbl2 = el.shadowRoot.getElementById('tab-label-2');
    const panel2 = el.shadowRoot.getElementById('tab-panel-2');
    return lbl2?.getAttribute('for') === 'tab2' &&
      lbl2?.getAttribute('aria-controls') === 'tab-panel-2' &&
      lbl2?.part.contains('tab') &&
      panel2?.getAttribute('aria-labelledby') === 'tab-label-2' &&
      panel2?.part.contains('panel');
  }, true);

  test('handles mismatched label and content counts safely', () => {
    const mismatch = document.createElement('a-tabset');
    const l1 = document.createElement('span'); l1.slot = 'label';
    const l2 = document.createElement('span'); l2.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content';
    mismatch.append(l1, l2, c1);
    document.body.append(mismatch);

    const lbl1 = mismatch.shadowRoot.getElementById('tab-label-1');
    const lbl2 = mismatch.shadowRoot.getElementById('tab-label-2');
    const result = lbl1.hasAttribute('aria-controls') && !lbl2.hasAttribute('aria-controls');
    mismatch.remove();
    return result;
  }, true);

  test('handles empty tabset (0 tabs) cleanly', () => {
    const empty = document.createElement('a-tabset');
    document.body.append(empty);
    const tabCount = empty.shadowRoot.querySelectorAll('#tabs > label').length;
    const panelCount = empty.shadowRoot.querySelectorAll('#panels > section').length;
    empty.remove();
    return tabCount === 0 && panelCount === 0;
  }, true);

  el.remove();
});

group('Tab Activation & State Management', () => {
  const { el } = createTabset(3, { active: 2 });

  test('respects initial active attribute on connect', () => {
    const inputs = el.shadowRoot.querySelectorAll('input[type="radio"]');
    const tabs = el.shadowRoot.querySelectorAll('#tabs > label');
    const panels = el.shadowRoot.querySelectorAll('#panels > section');

    return inputs[1].checked === true &&
      inputs[0].checked === false &&
      tabs[1].getAttribute('aria-selected') === 'true' &&
      tabs[0].getAttribute('aria-selected') === 'false' &&
      tabs[1].part.contains('active') &&
      !tabs[0].part.contains('active') &&
      tabs[1].tabIndex === 0 &&
      tabs[0].tabIndex === -1 &&
      panels[1].getAttribute('aria-hidden') === 'false' &&
      panels[0].getAttribute('aria-hidden') === 'true' &&
      panels[1].part.contains('active') &&
      !panels[0].part.contains('active');
  }, true);

  test('updates active state when el.active is changed programmatically', () => {
    el.active = 3;
    const tabs = el.shadowRoot.querySelectorAll('#tabs > label');
    const panels = el.shadowRoot.querySelectorAll('#panels > section');

    return tabs[1].getAttribute('aria-selected') === 'false' &&
      tabs[1].tabIndex === -1 &&
      !tabs[1].part.contains('active') &&
      panels[1].getAttribute('aria-hidden') === 'true' &&
      tabs[2].getAttribute('aria-selected') === 'true' &&
      tabs[2].tabIndex === 0 &&
      tabs[2].part.contains('active') &&
      panels[2].getAttribute('aria-hidden') === 'false' &&
      panels[2].part.contains('active');
  }, true);

  test('clicking a tab label activates that tab via radio change event', () => {
    const tab1 = el.shadowRoot.getElementById('tab-label-1');
    tab1.click();
    return el.active === 1 && tab1.getAttribute('aria-selected') === 'true';
  }, true);

  test('clamps active index visually to last tab when active exceeds tab count', () => {
    el.active = 99;
    const tab3 = el.shadowRoot.getElementById('tab-label-3');
    const panel3 = el.shadowRoot.getElementById('tab-panel-3');
    return tab3.getAttribute('aria-selected') === 'true' &&
      panel3.getAttribute('aria-hidden') === 'false';
  }, true);

  el.remove();
});

group('Keyboard Navigation & Roving Tabindex', () => {
  const { el } = createTabset(3, { align: 'row', active: 1 });
  const tabs = el.shadowRoot.getElementById('tabs');

  const press = (key, target = tabs, modifiers = {}) => {
    const evt = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...modifiers
    });
    target.dispatchEvent(evt);
    return evt;
  };

  test('vertical (align="row"): ArrowDown advances and wraps around', () => {
    el.active = 1;
    press('ArrowDown');
    const second = el.active;
    const focused2 = el.shadowRoot.activeElement?.id;
    press('ArrowDown');
    const third = el.active;
    press('ArrowDown');
    const wrapped = el.active;
    return equal([second, focused2, third, wrapped], [2, 'tab-label-2', 3, 1]);
  }, true);

  test('vertical (align="row"): ArrowUp goes back and wraps around', () => {
    el.active = 1;
    press('ArrowUp');
    const wrapped = el.active;
    const focused3 = el.shadowRoot.activeElement?.id;
    press('ArrowUp');
    return wrapped === 3 && focused3 === 'tab-label-3' && el.active === 2;
  }, true);

  test('vertical (align="row"): ignores ArrowLeft and ArrowRight', () => {
    el.active = 2;
    const e1 = press('ArrowRight');
    const e2 = press('ArrowLeft');
    return el.active === 2 && !e1.defaultPrevented && !e2.defaultPrevented;
  }, true);

  test('horizontal (align="column"): ArrowRight/ArrowLeft navigate and wrap', () => {
    el.align = 'column';
    el.active = 1;
    press('ArrowRight');
    const afterRight = el.active;
    press('ArrowLeft');
    press('ArrowLeft');
    const afterWrapLeft = el.active;
    return afterRight === 2 && afterWrapLeft === 3;
  }, true);

  test('horizontal (align="column"): ignores ArrowUp and ArrowDown', () => {
    el.align = 'column';
    el.active = 2;
    const e1 = press('ArrowDown');
    const e2 = press('ArrowUp');
    return el.active === 2 && !e1.defaultPrevented && !e2.defaultPrevented;
  }, true);

  test('Home and End jump to first and last tab', () => {
    el.active = 2;
    press('End');
    const atEnd = el.active;
    const focusedEnd = el.shadowRoot.activeElement?.id;
    press('Home');
    const atHome = el.active;
    const focusedHome = el.shadowRoot.activeElement?.id;
    return equal([atEnd, focusedEnd, atHome, focusedHome], [3, 'tab-label-3', 1, 'tab-label-1']);
  }, true);

  test('Enter and Space activate the target label', () => {
    el.active = 1;
    const lbl2 = el.shadowRoot.getElementById('tab-label-2');
    const lbl3 = el.shadowRoot.getElementById('tab-label-3');
    press('Enter', lbl2);
    const afterEnter = el.active;
    press(' ', lbl3);
    const afterSpace = el.active;
    return afterEnter === 2 && afterSpace === 3;
  }, true);

  test('ignores keydown events when modifier keys are pressed', () => {
    el.align = 'row';
    el.active = 1;
    press('ArrowDown', tabs, { ctrlKey: true });
    press('ArrowDown', tabs, { shiftKey: true });
    press('ArrowDown', tabs, { altKey: true });
    press('ArrowDown', tabs, { metaKey: true });
    return el.active === 1;
  }, true);

  el.remove();
});

group('Dynamic Light DOM Mutations (MutationObserver)', async () => {
  const { el, labels, contents } = createTabset(2);

  await test('adding a new tab & panel dynamically syncs slots', async () => {
    const lbl3 = document.createElement('span');
    lbl3.slot = 'label';
    lbl3.textContent = 'Tab 3';

    const content3 = document.createElement('div');
    content3.slot = 'content';
    content3.textContent = 'Panel 3';

    el.append(lbl3, content3);
    await wait(0);

    const tabLabels = el.shadowRoot.querySelectorAll('#tabs > label');
    const panels = el.shadowRoot.querySelectorAll('#panels > section');
    return tabLabels.length === 3 && panels.length === 3;
  }, true);

  await test('preserves focus on active shadow label when tabs mutate', async () => {
    const lbl2 = el.shadowRoot.getElementById('tab-label-2');
    lbl2.focus();

    const lbl4 = document.createElement('span');
    lbl4.slot = 'label';
    const content4 = document.createElement('div');
    content4.slot = 'content';
    el.append(lbl4, content4);
    await wait(0);

    return el.shadowRoot.activeElement?.id === 'tab-label-2';
  }, true);

  await test('removing tabs updates shadow DOM and clamps active tab', async () => {
    el.active = 4;
    // Remove last two label/content pairs
    const allLabels = [...el.querySelectorAll('[slot="label"]')];
    const allContents = [...el.querySelectorAll('[slot="content"]')];
    allLabels.slice(2).forEach((n) => n.remove());
    allContents.slice(2).forEach((n) => n.remove());
    await wait(0);

    const tabLabels = el.shadowRoot.querySelectorAll('#tabs > label');
    return tabLabels.length === 2 &&
      el.shadowRoot.getElementById('tab-label-2').getAttribute('aria-selected') === 'true';
  }, true);

  await test('changing slot attribute on a child triggers slot resync', async () => {
    const extra = document.createElement('span');
    extra.textContent = 'Dynamic';
    el.append(extra);
    await wait(0);

    const beforeCount = el.shadowRoot.querySelectorAll('#tabs > label').length;
    extra.slot = 'label';
    await wait(0);
    const afterAddCount = el.shadowRoot.querySelectorAll('#tabs > label').length;

    extra.removeAttribute('slot');
    await wait(0);
    const afterRemoveCount = el.shadowRoot.querySelectorAll('#tabs > label').length;

    return beforeCount === 2 && afterAddCount === 3 && afterRemoveCount === 2;
  }, true);

  el.remove();
});

group('Lazy Content Loading (data-tabsrc), Security & Sanitization', async () => {
  const makeResponse = (body, { ok = true, status = 200, contentType = 'text/html' } = {}) => ({
    ok,
    status,
    headers: new Headers(contentType ? { 'content-type': contentType } : {}),
    text: async () => body
  });

  await test('lazily fetches data-tabsrc only for the active tab and caches loadedSrc', async () => {
    const fetchSpy = spyOn(window, 'fetch').runs(async (url) => {
      if (url.endsWith('/tab1.html')) return makeResponse('<p>Loaded 1</p>');
      if (url.endsWith('/tab2.html')) return makeResponse('<p>Loaded 2</p>');
      return makeResponse('', { ok: false, status: 404 });
    });

    const el = document.createElement('a-tabset');
    el.noSanitize = true;

    const l1 = document.createElement('span'); l1.slot = 'label';
    const l2 = document.createElement('span'); l2.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content'; c1.dataset.tabsrc = '/tab1.html';
    const c2 = document.createElement('div'); c2.slot = 'content'; c2.dataset.tabsrc = '/tab2.html';
    el.append(l1, c1, l2, c2);

    try {
      document.body.append(el);
      await wait(0);

      const callsAfterMount = fetchSpy.callCount;
      const p1Html = c1.innerHTML;
      const p2Before = c2.innerHTML;

      // Activate tab 2
      el.active = 2;
      await wait(0);
      const callsAfterTab2 = fetchSpy.callCount;
      const p2Html = c2.innerHTML;

      // Re-activate tab 1 (should NOT re-fetch)
      el.active = 1;
      await wait(0);
      const callsAfterReturn = fetchSpy.callCount;

      return callsAfterMount === 1 &&
        p1Html === '<p>Loaded 1</p>' &&
        p2Before === '' &&
        callsAfterTab2 === 2 &&
        p2Html === '<p>Loaded 2</p>' &&
        callsAfterReturn === 2;
    } finally {
      fetchSpy.restore();
      el.remove();
    }
  }, true);

  await test('deduplicates concurrent fetches for the same active panel', async () => {
    let resolveFetch;
    const fetchSpy = spyOn(window, 'fetch').runs(() => new Promise((res) => {
      resolveFetch = () => res(makeResponse('<p>Once</p>'));
    }));

    const el = document.createElement('a-tabset');
    el.noSanitize = true;
    const l1 = document.createElement('span'); l1.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content'; c1.dataset.tabsrc = '/slow.html';
    el.append(l1, c1);

    try {
      document.body.append(el);
      // Trigger #updateActive again while fetch is still pending
      el.active = 1;
      el.setAttribute('active', '1');
      const countWhilePending = fetchSpy.callCount;

      resolveFetch();
      await wait(0);

      return countWhilePending === 1 && c1.innerHTML === '<p>Once</p>';
    } finally {
      fetchSpy.restore();
      el.remove();
    }
  }, true);

  await test('blocks non-HTTP(S) protocols and cross-origin URLs by default', async () => {
    const fetchSpy = spyOn(window, 'fetch').resolves(makeResponse('<p>Should not load</p>'));
    const errSpy = spyOn(console, 'error').returns(undefined);

    const el = document.createElement('a-tabset');
    const l1 = document.createElement('span'); l1.slot = 'label';
    const l2 = document.createElement('span'); l2.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content'; c1.dataset.tabsrc = 'javascript:alert(1)';
    const c2 = document.createElement('div'); c2.slot = 'content'; c2.dataset.tabsrc = 'https://cross-origin.example.invalid/tab.html';
    el.append(l1, c1, l2, c2);

    try {
      document.body.append(el);
      await wait(0);
      const protoBlocked = c1.textContent === 'Error loading content.' && fetchSpy.callCount === 0;

      el.active = 2;
      await wait(0);
      const crossOriginBlocked = c2.textContent === 'Error loading content.' && fetchSpy.callCount === 0;

      return protoBlocked && crossOriginBlocked;
    } finally {
      fetchSpy.restore();
      errSpy.restore();
      el.remove();
    }
  }, true);

  await test('allows cross-origin data-tabsrc when allow-cross-origin is set', async () => {
    const fetchSpy = spyOn(window, 'fetch').resolves(makeResponse('<p>Cross Origin OK</p>'));

    const el = document.createElement('a-tabset');
    el.allowCrossOrigin = true;
    el.noSanitize = true;

    const l1 = document.createElement('span'); l1.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content';
    c1.dataset.tabsrc = 'https://cross-origin.example.invalid/tab.html';
    el.append(l1, c1);

    try {
      document.body.append(el);
      await wait(0);
      return fetchSpy.callCount === 1 && c1.innerHTML === '<p>Cross Origin OK</p>';
    } finally {
      fetchSpy.restore();
      el.remove();
    }
  }, true);

  await test('handles HTTP error statuses and unsupported Content-Type gracefully', async () => {
    const fetchSpy = spyOn(window, 'fetch').runs(async (url) => {
      if (url.endsWith('/404.html')) return makeResponse('Not Found', { ok: false, status: 404 });
      return makeResponse('{"a":1}', { contentType: 'application/json' });
    });
    const errSpy = spyOn(console, 'error').returns(undefined);

    const el = document.createElement('a-tabset');
    const l1 = document.createElement('span'); l1.slot = 'label';
    const l2 = document.createElement('span'); l2.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content'; c1.dataset.tabsrc = '/404.html';
    const c2 = document.createElement('div'); c2.slot = 'content'; c2.dataset.tabsrc = '/data.json';
    el.append(l1, c1, l2, c2);

    try {
      document.body.append(el);
      await wait(0);
      const httpErrHandled = c1.textContent === 'Error loading content.';

      el.active = 2;
      await wait(0);
      const typeErrHandled = c2.textContent === 'Error loading content.';

      return httpErrHandled && typeErrHandled;
    } finally {
      fetchSpy.restore();
      errSpy.restore();
      el.remove();
    }
  }, true);

  await test('sanitizes fetched HTML using DOMPurify when available', async () => {
    const fetchSpy = spyOn(window, 'fetch').resolves(
      makeResponse('<p>Safe</p><img src=x onerror="alert(1)">')
    );
    const prevSanitizer = window.Sanitizer;
    const prevPurify = globalThis.DOMPurify;
    const canMaskSanitizer = !prevSanitizer ||
      Object.getOwnPropertyDescriptor(window, 'Sanitizer')?.configurable;

    let purifyCalledWith = null;
    globalThis.DOMPurify = {
      sanitize(html, opts) {
        purifyCalledWith = { html, opts };
        const frag = document.createDocumentFragment();
        const p = document.createElement('p');
        p.textContent = 'Sanitized';
        frag.append(p);
        return frag;
      }
    };

    if (prevSanitizer && canMaskSanitizer) {
      delete window.Sanitizer;
    }

    const el = document.createElement('a-tabset');
    el.sanitizeOptions = { FORBID_TAGS: ['img'] };
    const l1 = document.createElement('span'); l1.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content'; c1.dataset.tabsrc = '/xss.html';
    el.append(l1, c1);

    try {
      document.body.append(el);
      await wait(0);

      if (prevSanitizer && !canMaskSanitizer) {
        // Native Sanitizer is non-configurable in this browser; ensure content was still sanitized
        return c1.querySelector('p')?.textContent === 'Safe' &&
          !c1.querySelector('img')?.hasAttribute('onerror');
      }

      return purifyCalledWith?.opts?.RETURN_DOM_FRAGMENT === true &&
        equal(purifyCalledWith?.opts?.FORBID_TAGS, ['img']) &&
        c1.innerHTML === '<p>Sanitized</p>';
    } finally {
      fetchSpy.restore();
      if (prevPurify === undefined) delete globalThis.DOMPurify;
      else globalThis.DOMPurify = prevPurify;
      if (prevSanitizer && canMaskSanitizer) window.Sanitizer = prevSanitizer;
      el.remove();
    }
  }, true);

  await test('falls back safely to textContent when no sanitizer is available', async () => {
    const fetchSpy = spyOn(window, 'fetch').resolves(makeResponse('<b>Raw</b>'));
    const warnSpy = spyOn(console, 'warn').returns(undefined);

    const prevSanitizer = window.Sanitizer;
    const prevPurify = globalThis.DOMPurify;
    const canMaskSanitizer = !prevSanitizer ||
      Object.getOwnPropertyDescriptor(window, 'Sanitizer')?.configurable;

    if (prevSanitizer && canMaskSanitizer) delete window.Sanitizer;
    delete globalThis.DOMPurify;

    const el = document.createElement('a-tabset');
    const l1 = document.createElement('span'); l1.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content'; c1.dataset.tabsrc = '/fallback.html';
    el.append(l1, c1);

    try {
      document.body.append(el);
      await wait(0);

      if (prevSanitizer && !canMaskSanitizer) {
        return c1.textContent === 'Raw';
      }

      return warnSpy.callCount === 1 &&
        c1.textContent === '<b>Raw</b>' &&
        c1.querySelector('b') === null;
    } finally {
      fetchSpy.restore();
      warnSpy.restore();
      if (prevPurify !== undefined) globalThis.DOMPurify = prevPurify;
      if (prevSanitizer && canMaskSanitizer) window.Sanitizer = prevSanitizer;
      el.remove();
    }
  }, true);

  await test('aborts in-flight fetch when element disconnects or panel is removed', async () => {
    let capturedSignal = null;
    const fetchSpy = spyOn(window, 'fetch').runs((_url, init) => {
      capturedSignal = init.signal;
      return new Promise(() => {}); // Never resolves
    });

    const el = document.createElement('a-tabset');
    const l1 = document.createElement('span'); l1.slot = 'label';
    const c1 = document.createElement('div'); c1.slot = 'content'; c1.dataset.tabsrc = '/abort-disconnect.html';
    el.append(l1, c1);

    try {
      document.body.append(el);
      const activeBeforeDisconnect = capturedSignal?.aborted === false;
      el.remove();
      const abortedOnDisconnect = capturedSignal?.aborted === true;

      // Reconnect and test abort on panel removal
      capturedSignal = null;
      document.body.append(el);
      const activeAfterReconnect = capturedSignal?.aborted === false;
      c1.remove();
      await wait(0);
      const abortedOnPanelRemove = capturedSignal?.aborted === true;

      return activeBeforeDisconnect && abortedOnDisconnect && activeAfterReconnect && abortedOnPanelRemove;
    } finally {
      fetchSpy.restore();
      el.remove();
    }
  }, true);
});

group('Lifecycle: Disconnection & Reconnection', () => {
  const { el } = createTabset(2);

  test('disconnectedCallback cleans up shadow radio inputs, tabs, and panels', () => {
    el.remove();
    const inputs = el.shadowRoot.querySelectorAll('input[type="radio"]');
    const tabs = el.shadowRoot.getElementById('tabs').children;
    const panels = el.shadowRoot.getElementById('panels').children;
    return inputs.length === 0 && tabs.length === 0 && panels.length === 0;
  }, true);

  test('reconnecting restores shadow DOM, listeners, and active tab state', () => {
    el.active = 2;
    document.body.append(el);

    const inputs = el.shadowRoot.querySelectorAll('input[type="radio"]');
    const tabs = el.shadowRoot.querySelectorAll('#tabs > label');
    const panels = el.shadowRoot.querySelectorAll('#panels > section');

    const restored = inputs.length === 2 &&
      tabs.length === 2 &&
      panels.length === 2 &&
      tabs[1].getAttribute('aria-selected') === 'true';

    tabs[0].click();
    return restored && el.active === 1;
  }, true);

  el.remove();
});

runner.run();
