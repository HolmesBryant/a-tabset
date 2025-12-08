/**
 * Test Suite for ATabset using ATestRunner
 */
import ATabset from '../src/a-tabset.js';
import ATestRunner from './ATestRunner.min.js';

const runner = new ATestRunner(import.meta.url);
runner.output = 'a-testrunner';

const {
  group,
  test,
  wait,
  when,
  equal,
  spyOn
} = runner;

// --- Helper Functions ---

/**
 * Creates a fresh ATabset element with standard content
 * and appends it to the DOM.
 */
async function createFixture(attributes = {}) {
  const el = document.createElement('a-tabset');

  // Apply attributes
  for (const [key, val] of Object.entries(attributes)) {
    el.setAttribute(key, val);
  }

  // Add Light DOM content
  el.innerHTML = `
    <span slot="title">Tab 1</span>
    <article slot="content">Content 1</article>
    <span slot="title">Tab 2</span>
    <article slot="content">Content 2</article>
    <span slot="title">Tab 3</span>
    <article slot="content">Content 3</article>
  `;

  document.body.appendChild(el);

  // Wait for Custom Element upgrade and initial slot rendering
  await wait(50);

  return el;
}

/**
 * Cleanup helper
 */
function removeFixture(el) {
  if (el && el.isConnected) el.remove();
}

// --- Tests ---

group("Initialization & Defaults", () => {
  let el;

  test("Defaults: active=1, align=row", async () => {
    el = await createFixture();

    const isActiveDefault = el.active === 1;
    const isAlignDefault = el.align === 'row';

    removeFixture(el);
    return isActiveDefault && isAlignDefault;
  }, true);

  test("Shadow DOM Structure created", async () => {
    el = await createFixture();
    const track = el.shadowRoot.getElementById('tab-track');
    const content = el.shadowRoot.getElementById('content-track');

    const exists = !!track && !!content;
    removeFixture(el);
    return exists;
  }, true);
});

group("Accessibility & ARIA", () => {
  let el;

  test("Applies role='tab' to slotted titles", async () => {
    el = await createFixture();
    const titles = el.shadowRoot.querySelector('slot[name="title"]').assignedElements();

    // Check all titles have role="tab"
    const allRolesCorrect = titles.every(t => t.getAttribute('role') === 'tab');

    removeFixture(el);
    return allRolesCorrect;
  }, true);

  test("Applies role='tabpanel' to slotted content", async () => {
    el = await createFixture();
    const panels = el.shadowRoot.querySelector('slot[name="content"]').assignedElements();

    const allRolesCorrect = panels.every(p => p.getAttribute('role') === 'tabpanel');

    removeFixture(el);
    return allRolesCorrect;
  }, true);

  test("Sets initial aria-selected/aria-hidden based on active index", async () => {
    el = await createFixture(); // active is 1 by default
    const titles = el.shadowRoot.querySelector('slot[name="title"]').assignedElements();
    const panels = el.shadowRoot.querySelector('slot[name="content"]').assignedElements();

    // Tab 1 should be selected/visible
    const t1 = titles[0].getAttribute('aria-selected') === 'true';
    const p1 = panels[0].getAttribute('aria-hidden') === 'false';

    // Tab 2 should be unselected/hidden
    const t2 = titles[1].getAttribute('aria-selected') === 'false';
    const p2 = panels[1].getAttribute('aria-hidden') === 'true';

    removeFixture(el);
    return t1 && p1 && t2 && p2;
  }, true);
});

group("State Changes", () => {
  let el;

  test("Updating 'active' attribute updates ARIA state", async () => {
    el = await createFixture();

    // Change to tab 2
    el.setAttribute('active', '2');
    await wait(20); // Wait for MutationObserver/attributeChangedCallback

    const titles = el.shadowRoot.querySelector('slot[name="title"]').assignedElements();

    // Tab 1 unselected, Tab 2 selected
    const t1 = titles[0].getAttribute('aria-selected') === 'false';
    const t2 = titles[1].getAttribute('aria-selected') === 'true';
    console.log(t1, t2)
    removeFixture(el);
    return t1 && t2;
  }, true);

  test("Clicking a tab updates active state", async () => {
    el = await createFixture();
    const titles = el.shadowRoot.querySelector('slot[name="title"]').assignedElements();
    const targetTab = titles[2]; // Tab 3

    // Dispatch click on the slotted element (bubbles to internal listener)
    targetTab.click();
    await wait(20);

    const isActiveCorrect = el.active === 3;
    const isAriaCorrect = targetTab.getAttribute('aria-selected') === 'true';

    removeFixture(el);
    return isActiveCorrect && isAriaCorrect;
  }, true);
});

group("Keyboard Navigation", () => {
  let el;

  test("ArrowRight moves focus forward (wraps)", async () => {
    el = await createFixture();
    el.active = 2;
    await wait(10);
    const track = el.shadowRoot.getElementById('tab-track');

    // Simulate ArrowRight
    track.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }));
    await wait(10);
    const step1 = el.active; // Should be 3

    // Simulate ArrowRight again (wrap to 1)
    track.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }));
    await wait(10);
    const step2 = el.active; // Should be 1

    removeFixture(el);
    return equal([step1, step2], [3, 1]);
  }, true);

  test("Home key jumps to first tab", async () => {
    el = await createFixture();
    el.active = 3;
    await wait(10);

    const track = el.shadowRoot.getElementById('tab-track');
    track.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }));
    await wait(10);

    const res = el.active;
    removeFixture(el);
    return res;
  }, 1);
});

group("Lazy Loading", () => {
  let el;

  test("Fetches content when src is present and tab is activated", async () => {
    // 1. Mock fetch using spyOn
    const mockHtml = "<p>Loaded Content</p>";
    const fetchSpy = spyOn(window, 'fetch');

    // Configure spy to return a successful response
    fetchSpy.resolves({
      ok: true,
      text: async () => mockHtml
    });

    // 2. Setup element
    el = document.createElement('a-tabset');
    el.setAttribute('sanitize', 'false'); // Disable sanitization to avoid network call for DOMPurify
    el.innerHTML = `
      <span slot="title">Static</span>
      <div>Content</div>
      <span slot="title">Lazy</span>
      <div slot="content" id="lazy-panel" src="/mock-endpoint">Loading...</div>
    `;
    document.body.append(el);
    await wait(50);

    // 3. Activate the lazy tab
    el.active = 2;

    // 4. Wait for the async fetch to resolve inside the component
    // Using `when` to poll until the text content updates
    const lazyPanel = el.querySelector('#lazy-panel');

    await when(() => lazyPanel.innerHTML === mockHtml, 500);

    const result = lazyPanel.innerHTML;
    const loadedAttr = lazyPanel.dataset.loaded;

    // Cleanup
    fetchSpy.restore();
    removeFixture(el);

    return result === mockHtml && loadedAttr === 'true';
  }, true);

  test("Handles fetch errors gracefully", async () => {
    const fetchSpy = spyOn(window, 'fetch');
    fetchSpy.rejects(new Error("Network Error"));

    el = document.createElement('a-tabset');
    el.innerHTML = `
      <span slot="title">Tab 1</span>
      <div>Content</div>
      <span slot="title">Error Tab</span>
      <div slot="content" id="error-panel" src="/fail">Loading...</div>
    `;
    document.body.append(el);
    await wait(50);

    // Suppress console.error for this specific test since we expect an error log
    const consoleSpy = spyOn(console, 'error');

    el.active = 2;
    await wait(50); // Give time for fetch failure handling

    const panel = el.querySelector('#error-panel');
    const result = panel.textContent;

    fetchSpy.restore();
    consoleSpy.restore();
    removeFixture(el);

    return result;
  }, "Error loading content.");
});

runner.run();
